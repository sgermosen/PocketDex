/** Sofa mode: tap on the map and the figure strolls there along paths and pavements. */
import type { Vec2 } from '@game/core';
import { BALANCE, distance } from '@game/core';
import { hypot, lengthOf } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import { groundOf, ROAD_HALF_M } from '../map/ground.ts';
import type { GlobeMap, WalkStep } from '../types.ts';
import { headingOf, StepMaker } from './common.ts';
import type { Route } from './route.ts';
import { OFF_ROAD, routeBetween } from './route.ts';
import { Slider } from './slide.ts';

/** Distance to the middle of the road: major, street, path, off the road. */
const PAVEMENT_M = [ROAD_HALF_M.major + 1.5, ROAD_HALF_M.street + 1.3, 0, 0];
/** Short ways are walked straight on. */
const STRAIGHT_M = 32;
const POINT_M = 6;
/** The figure cuts corners a little, like everybody does. */
const ROUND_M = 2;
const ARRIVED_M = 1.5;
const MAX_TICK_MS = 1000;
/** A figure that has not come closer after a way this long is caught somewhere: it stands still. */
const PATIENCE_M = 150;
const CLOSER_M = 5;

export class StrollWalker {
  private readonly ground: Ground;
  private readonly steps: StepMaker;
  private pos: Vec2;
  private headingDeg = 0;
  private track: Track | null = null;
  /** Where no road leads. `best` = how close it has come, `left` = metres before it gives up. */
  private slider: { slider: Slider; to: Vec2; best: number; left: number } | null = null;

  constructor(map: GlobeMap, start: Vec2) {
    this.ground = groundOf(map);
    this.steps = new StepMaker(map);
    this.pos = this.reachable(start);
  }

  /** The way that is still ahead, for the dotted line on the map: x, y, x, y... Empty while standing. */
  get route(): number[] {
    if (this.slider) return [this.pos.x, this.pos.y, this.slider.to.x, this.slider.to.y];
    return this.track?.rest() ?? [];
  }

  goTo(target: Vec2): void {
    const to = this.reachable(target);
    this.slider = null;
    this.track = null;
    const d = distance(this.pos, to);
    if (d < ARRIVED_M) return;
    const line: Route = { p: [this.pos.x, this.pos.y, to.x, to.y], cls: [OFF_ROAD] };
    const open = this.isOpen(this.pos, to);
    const route = open && d < STRAIGHT_M ? null : routeBetween(this.ground, this.pos, to);
    if (route && !(open && this.ground.openLand && lengthOf(route.p) > d * 1.35))
      this.track = new Track(pavement(this.ground, route));
    else if (open) this.track = new Track(line.p);
    else this.slider = { slider: new Slider(this.ground, this.pos), to, best: d, left: PATIENCE_M };
  }

  stop(): void {
    this.track = null;
    this.slider = null;
  }

  /** null while standing. */
  tick(dtMs: number): WalkStep | null {
    if ((!this.track && !this.slider) || !(dtMs > 0)) return null;
    const ms = Math.min(dtMs, MAX_TICK_MS);
    const way = (BALANCE.movement.strollSpeedMs * ms) / 1000;
    const before = this.pos;
    if (this.track) {
      this.track.done += way;
      this.pos = this.track.smooth(this.track.done);
      if (this.track.done >= this.track.length) this.track = null;
    } else if (this.slider) {
      const { slider, to } = this.slider;
      slider.move(headingOf(to.x - this.pos.x, to.y - this.pos.y), Math.min(way, distance(this.pos, to)), false);
      this.pos = { ...slider.pos };
      const away = distance(this.pos, to);
      const closer = away < this.slider.best - CLOSER_M;
      if (closer) this.slider.best = away;
      this.slider.left = closer ? PATIENCE_M : this.slider.left - way;
      if (this.slider.left <= 0 || away < ARRIVED_M) this.slider = null;
    }
    const meters = distance(before, this.pos);
    if (meters > 0.01) this.headingDeg = headingOf(this.pos.x - before.x, this.pos.y - before.y);
    return this.steps.make(this.pos, this.headingDeg, meters, ms, false);
  }

  /** No house, water or road for cars in between. */
  private isOpen(a: Vec2, b: Vec2): boolean {
    const n = Math.ceil(distance(a, b) / 2);
    for (let i = 1; i < n; i++) {
      const [x, y] = [a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n];
      if (!this.ground.walkable(x, y) || this.ground.onRoad(x, y, 0)) return false;
    }
    return true;
  }

  /** The closest point where a figure can stand, for a tap on a house, in a lake or outside the globe. */
  private reachable(p: Vec2): Vec2 {
    const far = hypot(p.x, p.y);
    const inside = far > this.ground.radiusM - 3 ? (this.ground.radiusM - 3) / far : 1;
    const c = { x: p.x * inside, y: p.y * inside };
    for (let r = 0; r <= 120; r += 3) {
      const n = r ? 12 : 1;
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2;
        const [x, y] = [c.x + Math.sin(angle) * r, c.y + Math.cos(angle) * r];
        if (this.ground.walkable(x, y)) return { x, y };
      }
    }
    return c;
  }
}

/** Moves the way from the middle of the road to the pavement on the side where the figure comes from. */
function pavement(ground: Ground, route: Route): number[] {
  const { p, cls } = route;
  const first = cls.findIndex((c) => c !== OFF_ROAD);
  if (first < 0) return p;
  const cross = (i: number): number =>
    (p[i * 2 + 2]! - p[i * 2]!) * (p[1]! - p[i * 2 + 1]!) - (p[i * 2 + 3]! - p[i * 2 + 1]!) * (p[0]! - p[i * 2]!);
  const side = cross(first) < 0 ? -1 : 1;
  const points: Shifted[] = [];
  const add = (x: number, y: number, off: Vec2): void => {
    points.push({ x, y, off, share: roomFor(ground, x, y, off) });
  };
  for (let i = 0; i * 2 < p.length; i++) {
    const [x, y] = [p[i * 2]!, p[i * 2 + 1]!];
    const before = i ? part(p, i - 1, side) : null;
    const after = i < cls.length ? part(p, i, side) : null;
    const [o1, o2] = [before ? PAVEMENT_M[cls[i - 1]!]! : 0, after ? PAVEMENT_M[cls[i]!]! : 0];
    const off = !before || !after ? { x: 0, y: 0 } : corner(before, after, o1, o2);
    add(x, y, off);
    if (!after) continue;
    const l = hypot(p[i * 2 + 2]! - x, p[i * 2 + 3]! - y);
    for (let s = POINT_M; s < l - POINT_M / 2; s += POINT_M)
      add(x + ((p[i * 2 + 2]! - x) * s) / l, y + ((p[i * 2 + 3]! - y) * s) / l, { x: after.x * o2, y: after.y * o2 });
  }
  // begin to come closer one point before the bridge
  return points.flatMap(({ x, y, off }, i) => {
    const share = Math.min(
      points[Math.max(0, i - 1)]!.share,
      points[i]!.share,
      points[Math.min(points.length - 1, i + 1)]!.share,
    );
    return [x + off.x * share, y + off.y * share];
  });
}

interface Shifted extends Vec2 {
  off: Vec2;
  share: number;
}

/** Unit vector to the side of a part of the way. */
function part(p: number[], i: number, side: number): Vec2 {
  const dx = p[i * 2 + 2]! - p[i * 2]!;
  const dy = p[i * 2 + 3]! - p[i * 2 + 1]!;
  const l = hypot(dx, dy) || 1;
  return { x: (-dy / l) * side, y: (dx / l) * side };
}

/** The point that has the wished distance to both parts. */
function corner(a: Vec2, b: Vec2, da: number, db: number): Vec2 {
  const det = a.x * b.y - a.y * b.x;
  const most = Math.max(da, db);
  if (Math.abs(det) < 0.25) return { x: ((a.x + b.x) / 2) * most, y: ((a.y + b.y) / 2) * most };
  const x = (da * b.y - db * a.y) / det;
  const y = (a.x * db - b.x * da) / det;
  const l = hypot(x, y);
  const limit = Math.min(1, (most * 1.6) / (l || 1));
  return { x: x * limit, y: y * limit };
}

/** On bridges and between narrow houses the figure comes closer to the middle: which share of the shift is free? */
const roomFor = (ground: Ground, x: number, y: number, off: Vec2): number =>
  [1, 0.6, 0.3].find((k) => ground.walkable(x + off.x * k, y + off.y * k)) ?? 0;

/** A line that can be asked for the point after so many metres. */
class Track {
  done = 0;
  readonly length: number;
  private readonly p: number[];
  private readonly at: number[] = [0];

  constructor(p: number[]) {
    this.p = p;
    for (let i = 2; i < p.length; i += 2)
      this.at.push(this.at[this.at.length - 1]! + hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!));
    this.length = this.at[this.at.length - 1]!;
  }

  private point(s: number): Vec2 {
    const { p, at } = this;
    const i = Math.max(
      1,
      at.findIndex((v) => v >= s),
    );
    if (s >= this.length) return { x: p[p.length - 2]!, y: p[p.length - 1]! };
    const l = at[i]! - at[i - 1]!;
    const t = l ? Math.max(0, s - at[i - 1]!) / l : 0;
    return {
      x: p[i * 2 - 2]! + (p[i * 2]! - p[i * 2 - 2]!) * t,
      y: p[i * 2 - 1]! + (p[i * 2 + 1]! - p[i * 2 - 1]!) * t,
    };
  }

  /** Corners are rounded: the middle between a little before and a little ahead. */
  smooth(s: number): Vec2 {
    const r = Math.min(ROUND_M, Math.max(0, s), Math.max(0, this.length - s));
    const [a, b, c] = [this.point(s - r), this.point(s), this.point(s + r)];
    return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
  }

  rest(): number[] {
    const here = this.smooth(this.done);
    const out = [here.x, here.y];
    this.at.forEach((s, i) => {
      if (s > this.done + ROUND_M) out.push(this.p[i * 2]!, this.p[i * 2 + 1]!);
    });
    return out;
  }
}
