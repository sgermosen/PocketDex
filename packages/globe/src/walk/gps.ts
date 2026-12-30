/**
 * From raw satellite positions to walked metres. A phone on a table wanders around by many metres because the error of
 * GPS changes slowly, so smoothing is not enough. While the player rests, nothing counts; only when the phone is
 * clearly farther away than its error can explain, the way counts, and then from its first step.
 */

import type { Vec2 } from '@game/core';
import { BALANCE, project } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { GlobeMap, WalkStep } from '../types.ts';
import { HurryWatch, headingOf, kmh, Order, StepMaker } from './common.ts';
import { Smoother } from './smoother.ts';

export interface GpsFix {
  lat: number;
  lng: number;
  /** Radius in which the phone is with about 68 %. */
  accuracyM: number;
  /** Metres per second if the chip has measured it; null or negative when unknown. */
  speed?: number | null;
  /** Milliseconds. */
  t: number;
}

export interface GpsWalkerOptions {
  /** Fixes worse than this are ignored. */
  maxAccuracyM?: number;
}

const M = BALANCE.movement;
/** The error of one fix is still in the fixes of the next seconds, so they are worth less than independent ones. */
const ERROR_LASTS_S = 8;
/** A rest ends when the phone is this many accuracy radii away. */
const SURE_RADII = 3.3;
const SURE_M = 20;
/** With a measured walking speed much less is enough. */
const SURE_MOVING_M = 8;
/** Without a measured speed so many fixes in a row must say so: a single wild one is not a walk. */
const SURE_FIXES = 3;
/**
 * Indoors a phone hops between radio masts. From one fix to the next a resting player gets this far at most, plus some
 * metres per second and half of the accuracy. Phones keep quiet while nothing changes, so a long silence means rest:
 * after SILENCE_S it does not make a longer way any more believable.
 */
const HOP_M = 8;
const HOP_MS = 1.5;
const SILENCE_S = 5;
/** The resting point follows the slow drift of the satellites with this time constant. */
const DRIFT_S = 60;
/** The way is measured in pieces at least this long: shorter ones measure the noise. */
const PIECE_M = 10;
/** So many pieces without getting anywhere are play in a small place, not noise. */
const PLAY_PIECES = 6;
const REST_WINDOW_S = 26;
const REST_M = 9;
const REST_RADII = 0.9;
/** Measured speeds, metres per second. */
const MOVING_MS = 0.5;
const RESTING_MS = 0.25;
/** This many surprising fixes in a row are the truth. */
const SUSPECTS = 3;
/** The drawn figure hangs on a leash of so many accuracy radii: short while walking (exact), long at rest (calm). */
const LEASH_WALK = 0.15;
const LEASH_UNKNOWN = 1.3;
const LEASH_REST = 2.5;
const LEASH_S = 6;
const HEADING_M = 4;

interface Point extends Vec2 {
  t: number;
}

interface Piece {
  d: number;
  ms: number;
}

const apart = (a: Vec2, b: Vec2): number => hypot(a.x - b.x, a.y - b.y);

export class GpsWalker {
  private readonly map: GlobeMap;
  private readonly maxAccuracyM: number;
  private readonly steps: StepMaker;
  private readonly hurry = new HurryWatch();
  private readonly order = new Order();
  private filter: Smoother | null = null;
  private last = Number.NEGATIVE_INFINITY;
  /** The last fix that was believed, as it came. */
  private raw: Vec2 = { x: 0, y: 0 };
  private walking = false;
  /** Resting: so many fixes in a row were far away. */
  private farFixes = 0;
  /** Resting: the middle of the cloud of fixes. Walking: end of the last piece of the way. */
  private anchor: Point = { x: 0, y: 0, t: 0 };
  /** Pieces that are measured, but the player might still have turned round and come back. */
  private open: Array<Piece & { from: Point }> = [];
  private recent: Point[] = [];
  private speeds: Array<{ t: number; v: number }> = [];
  /** Way and time by measured speed since the last piece. */
  private rolled = { m: 0, s: 0 };
  private suspects: Point[] = [];
  private shown: Vec2 = { x: 0, y: 0 };
  private leash = 0;
  private turnedAt: Vec2 = { x: 0, y: 0 };
  private headingDeg = 0;

  constructor(map: GlobeMap, options: GpsWalkerOptions = {}) {
    this.map = map;
    this.maxAccuracyM = options.maxAccuracyM ?? M.maxAccuracyM;
    this.steps = new StepMaker(map);
  }

  /** null: this fix was not good enough, nothing has changed. */
  push(fix: GpsFix): WalkStep | null {
    const { lat, lng, accuracyM, t } = fix;
    if (![lat, lng, accuracyM, t].every(Number.isFinite) || Math.abs(lat) > 90 || accuracyM > this.maxAccuracyM)
      return null;
    const order = this.order.check(t, this.suspects[this.suspects.length - 1]?.t ?? this.last);
    if (order === 'late') return null;
    if (order === 'clock changed') [this.filter, this.suspects] = [null, []];
    const at: Point = { ...project(this.map.globe.center, { lat, lng }), t };
    const accuracy = Math.max(3, accuracyM);
    const gap = (t - this.last) / 1000;
    // 68 % of a round cloud lie within 1.5 standard deviations
    const variance = (accuracy / 1.5) ** 2 * Math.max(1, ERROR_LASTS_S / gap);
    if (!this.filter || gap > M.maxGapS) {
      // first fix, or the first one after a tunnel or after a change of the clock: a new start
      this.hurry.forget();
      const trail = this.suspects.filter((p) => t - p.t <= M.maxGapS * 1000);
      return this.startAt([...trail, at], accuracy, variance);
    }
    if (!this.filter.believes(at.x, at.y, variance, gap) || this.hops(at, accuracy, gap)) {
      this.suspects.push(at);
      return this.suspects.length < SUSPECTS ? null : this.startAt(this.suspects, accuracy, variance);
    }
    this.last = t;
    this.raw = at;
    this.suspects = [];
    this.filter.push(at.x, at.y, variance, gap);
    this.noteSpeed(fix.speed, t, gap);
    const here: Point = { x: this.filter.x, y: this.filter.y, t };
    this.recent.push(here);
    while (this.recent.length > 2 && t - this.recent[1]!.t >= REST_WINDOW_S * 1000) this.recent.shift();

    const tooFast = this.hurry.push(t, at.x, at.y);
    const piece = this.walking ? this.walk(here, accuracy) : this.rest(here, accuracy, gap);
    this.draw(here, accuracy, gap);
    const counts = piece && !tooFast;
    return this.steps.make(this.shown, this.headingDeg, counts ? piece.d : 0, counts ? piece.ms : 0, tooFast);
  }

  private hops(at: Vec2, accuracy: number, gap: number): boolean {
    return !this.walking && apart(at, this.raw) > HOP_M + HOP_MS * Math.min(gap, SILENCE_S) + accuracy / 2;
  }

  /** We are somewhere else now, nobody knows on which way: no metres up to the first point of the trail. */
  private startAt(trail: Point[], accuracy: number, variance: number): WalkStep {
    const first = trail[0]!;
    const at = trail[trail.length - 1]!;
    // farther and farther away from the last good place: a phone that speaks rarely, in the hand of somebody who walks
    this.walking = apart(at, this.raw) - apart(first, this.raw) >= Math.max(PIECE_M, accuracy);
    let tooFast = false;
    for (const p of trail) tooFast = this.hurry.push(p.t, p.x, p.y);
    this.filter = new Smoother(at.x, at.y, variance);
    this.last = at.t;
    this.raw = at;
    this.farFixes = 0;
    this.anchor = { ...first };
    this.open = [];
    this.recent = [at];
    this.speeds = [];
    this.rolled = { m: 0, s: 0 };
    this.suspects = [];
    if (this.walking) this.measure(at);
    else this.anchor = { ...at };
    this.shown = { x: at.x, y: at.y };
    this.turnedAt = this.shown;
    return this.steps.make(at, this.headingDeg, 0, 0, tooFast);
  }

  private noteSpeed(speed: number | null | undefined, t: number, gap: number): void {
    if (typeof speed === 'number' && speed >= 0 && Number.isFinite(speed)) {
      this.speeds.push({ t, v: speed });
      this.rolled.m += speed * gap;
      this.rolled.s += gap;
    }
    this.speeds = this.speeds.filter((s) => t - s.t <= 12_000);
  }

  /** Average measured speed of the last seconds, or null when the phone does not tell. */
  private measured(): number | null {
    const { speeds } = this;
    return speeds.length < 3 ? null : speeds.reduce((sum, s) => sum + s.v, 0) / speeds.length;
  }

  private get moves(): boolean {
    return (this.measured() ?? 0) > MOVING_MS;
  }

  /** How far away nobody can doubt that somebody walks. */
  private sure(accuracy: number): number {
    if (this.moves) return Math.max(SURE_MOVING_M, accuracy);
    return Math.max(SURE_M, SURE_RADII * accuracy) * (this.measured() === null ? 1 : 1.5);
  }

  private rest(here: Point, accuracy: number, gap: number): Piece | null {
    const { anchor } = this;
    const d = apart(here, anchor);
    const sure = this.sure(accuracy);
    this.farFixes = d >= sure ? this.farFixes + 1 : 0;
    if (this.farFixes >= (this.moves ? 1 : SURE_FIXES)) {
      this.walking = true;
      this.farFixes = 0;
      this.rolled = { m: 0, s: 0 };
      this.recent = [here];
      this.measure(here);
      return this.release();
    }
    // farther out it might be the beginning of a walk: the point follows only very slowly
    const share = 1 - Math.exp(-gap / (d < sure / 2 ? DRIFT_S : DRIFT_S * 5));
    anchor.x += (here.x - anchor.x) * share;
    anchor.y += (here.y - anchor.y) * share;
    if (d < sure / 3) anchor.t = here.t;
    return null;
  }

  private walk(here: Point, accuracy: number): Piece | null {
    if (apart(here, this.anchor) >= Math.max(PIECE_M, accuracy)) this.measure(here);
    const speed = this.measured();
    const first = this.recent[0]!;
    const stillness = Math.max(REST_M, REST_RADII * accuracy);
    const stays = here.t - first.t >= (REST_WINDOW_S - 2) * 1000 && apart(here, first) < stillness;
    if (speed === null ? stays : speed < RESTING_MS) return this.settle(here, stillness);
    const start = this.open[0]?.from;
    if (!start) return null;
    return speed !== null || apart(here, start) >= this.sure(accuracy) || this.open.length > PLAY_PIECES
      ? this.release()
      : null;
  }

  /** The player has stopped. Of the open pieces only the distance that was really made counts. */
  private settle(here: Point, stillness: number): Piece | null {
    if (this.speeds.length && this.rolled.m > 1) this.measure(here);
    const calm = this.recent.filter((p) => here.t - p.t <= 10_000);
    const middle: Point = {
      x: calm.reduce((s, p) => s + p.x, 0) / calm.length,
      y: calm.reduce((s, p) => s + p.y, 0) / calm.length,
      t: here.t,
    };
    const from = this.open[0]?.from ?? this.anchor;
    const made = apart(middle, from);
    const sum = this.speeds.length ? this.release() : null;
    this.walking = false;
    this.anchor = middle;
    this.open = [];
    return sum ?? (made > stillness ? { d: made, ms: here.t - from.t } : null);
  }

  /** Ends a piece of the way here. Pieces that are faster than anybody walks are thrown away. */
  private measure(to: Point): void {
    const from = this.anchor;
    const ms = to.t - from.t;
    let d = apart(to, from);
    // measured speed is much more exact than two uncertain positions, and it knows the bends
    const { m, s } = this.rolled;
    if (s * 1000 > ms * 0.7) d = Math.min((m / s) * (ms / 1000), d * 2);
    this.rolled = { m: 0, s: 0 };
    if (ms > 0 && kmh((d / ms) * 1000) <= M.hurryKmh) this.open.push({ from, d, ms });
    this.anchor = { ...to };
  }

  private release(): Piece | null {
    const sum = { d: 0, ms: 0 };
    for (const { d, ms } of this.open) {
      sum.d += d;
      sum.ms += ms;
    }
    this.open = [];
    return sum.d > 0 ? sum : null;
  }

  private draw(here: Point, accuracy: number, gap: number): void {
    const calm = this.measured() === null ? LEASH_UNKNOWN : LEASH_REST;
    const wanted = accuracy * (this.walking || this.moves ? LEASH_WALK : calm);
    this.leash += (wanted - this.leash) * (1 - Math.exp(-gap / LEASH_S));
    const d = apart(here, this.shown);
    if (d > this.leash) {
      const pull = (d - this.leash) / d;
      this.shown = {
        x: this.shown.x + (here.x - this.shown.x) * pull,
        y: this.shown.y + (here.y - this.shown.y) * pull,
      };
    }
    if (apart(this.shown, this.turnedAt) >= HEADING_M) {
      this.headingDeg = headingOf(this.shown.x - this.turnedAt.x, this.shown.y - this.turnedAt.y);
      this.turnedAt = this.shown;
    }
  }
}
