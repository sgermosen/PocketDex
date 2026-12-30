/**
 * A child whose whole outing is played ahead of time, with the real rules and from the state that the server has given. What it would
 * have tapped and walked is kept as a plan, and a pretended phone does all of it later, each thing when its time has come.
 */
import type { Command, GameContent, GameEvent, PlayerState } from '@game/core';
import { hash32, isSystemCommand, MINUTE, Rng } from '@game/core';
import type { Habit } from '../../packages/content/test/family/habits.ts';
import { HABITS } from '../../packages/content/test/family/habits.ts';
import { atHome, rest, unpack } from '../../packages/content/test/family/model-home.ts';
import { goOut } from '../../packages/content/test/family/model-outing.ts';
import { ModelPlayer } from '../../packages/content/test/family/model-player.ts';

export type Step =
  | { at: number; do: 'run'; cmd: Command }
  /** The app tells the rules how long somebody has played: BEAT_MS in apps/mobile/src/state/start.ts. */
  | { at: number; do: 'beat' };

export interface Plan {
  steps: Step[];
  /** What this player should be in the end, if nothing gets lost. */
  end: PlayerState;
}

/** The same as FLUSH_MS in apps/mobile/src/state/world/store.ts and TICK_MS in state/start.ts. */
const WALK_PIECE_MS = 5_000;
const BEAT_MS = 30_000;
/** Nobody taps faster than this for long, not even on the sofa. */
const TAP_MS = 1_500;
/** An outing of 25 minutes leads this far, with stops on the way. */
const METERS_PER_MINUTE = 48;

export class Recorder extends ModelPlayer {
  readonly steps: Step[] = [];
  /** Nobody new is greeted after this, and everybody turns round. */
  private readonly homeAt: number;
  /** Up to here everything is in the plan. */
  private told: number;
  private beatAt: number;

  constructor(content: GameContent, habit: Habit, saved: PlayerState, start: number, tz: number, minutes: number) {
    super(content, habit, saved.id, start, tz, false, saved);
    this.homeAt = start + minutes * MINUTE;
    this.told = start;
    this.beatAt = start;
  }

  override spend(seconds: number): void {
    // the server only knows whole milliseconds
    this.now += Math.round(seconds * 1_000);
  }

  override report(): void {
    this.pass(this.now);
  }

  override run(cmd: Command): GameEvent[] | null {
    // the server gives presents, and rules are a matter of the grown-ups' room
    if (isSystemCommand(cmd) || cmd.type === 'safety.update') return null;
    if ((cmd.type === 'walk' || cmd.type === 'purify.start') && this.now >= this.homeAt) return null;
    if (cmd.type === 'walk') return this.walk(cmd);
    const last = this.steps.at(-1);
    if (last?.do === 'run') this.now = Math.max(this.now, last.at + TAP_MS);
    this.pass(this.now);
    return this.keep(cmd);
  }

  private keep(cmd: Command): GameEvent[] | null {
    const events = super.run(cmd);
    // a button that the app would not show is not tapped
    if (events) this.steps.push({ at: this.now, do: 'run', cmd });
    return events;
  }

  /** Time goes by up to `end`, and the app says so every half minute. */
  private pass(end: number): void {
    for (; this.beatAt + BEAT_MS <= end; ) {
      this.beatAt += BEAT_MS;
      this.now = this.beatAt;
      super.run({ type: 'tick', activeMs: BEAT_MS });
      this.steps.push({ at: this.now, do: 'beat' });
    }
    this.told = end;
    this.now = end;
  }

  /** The model says once per hundred metres what a phone says every few seconds. */
  private walk({ meters, ms, ...how }: Extract<Command, { type: 'walk' }>): GameEvent[] | null {
    const end = this.now;
    const start = Math.max(this.told, end - ms);
    const pieces = Math.max(1, Math.ceil((end - start) / WALK_PIECE_MS));
    const events: GameEvent[] = [];
    for (let i = 1; i <= pieces; i++) {
      this.pass(Math.round(start + ((end - start) * i) / pieces));
      const news = this.keep({
        ...how,
        meters: Math.max(0.1, Math.round((meters / pieces) * 10) / 10),
        ms: Math.max(1, Math.round((end - start) / pieces)),
      });
      if (!news) return events.length ? events : null;
      events.push(...news);
    }
    return events;
  }
}

/** Everybody walks as fast as the youngest one. */
const PACE: Habit = HABITS[0];

/** One outing with everything that belongs to it: the handshake, the walk, the campfire and a while in the garden. */
export function planOuting(
  content: GameContent,
  saved: PlayerState,
  when: { start: number; tz: number; minutes: number /** Who walks together sees the same places. */; route: string },
): Plan {
  const p = new Recorder(content, PACE, saved, when.start, when.tz, when.minutes);
  if (!Object.keys(saved.creatures).length) p.run({ type: 'starter.choose', speciesId: p.dice.pick(content.starters) });
  // somebody closed the app in the middle of a walk
  if (saved.outing) p.run({ type: 'outing.end' });
  const route = new Rng(hash32(when.route));
  goOut(p, { meters: when.minutes * METERS_PER_MINUTE, sofa: false, route }, { unpack, rest });
  p.run({ type: 'outing.end' });
  atHome(p);
  return { steps: p.steps, end: p.state };
}
