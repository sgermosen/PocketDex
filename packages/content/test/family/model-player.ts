/** One child with one phone. Knows the time, sends commands to the real rules and keeps a diary. */
import type {
  Command,
  GameContent,
  GameErrorCode,
  GameEvent,
  Objective,
  PlayerState,
  Ring,
  Species,
  StageDef,
  StageProgress,
} from '@game/core';
import {
  allQuests,
  currentStage,
  execute,
  MINUTE,
  matchesPurify,
  matchOpen,
  newPlayer,
  peekStage,
  questDone,
  Rng,
  targetOf,
} from '@game/core';
import type { Habit } from './habits.ts';

export interface OutingNote {
  /** 1 = the day on which the family started. */
  day: number;
  meters: number;
  minutes: number;
  helped: number;
  newPages: number;
  /** A round outside, an afternoon on the sofa, or a short visit to somebody who waits at home. */
  kind: 'walk' | 'sofa' | 'visit';
}

export interface Diary {
  outings: OutingNote[];
  /** Number of the outing with the first Glow-Up. */
  firstGlowUp: number | null;
  /** Number of the outing in which each stage was cleared and each quest was done for the first time. */
  stages: Record<string, number>;
  quests: Record<string, number>;
  /** Day on which each globe was finished. */
  globes: Record<string, number>;
  /** Tries per Cheer-Off. */
  tries: Record<string, number>;
  won: Record<string, number>;
  /** Buttons by day: what came in, and what was spent for what. */
  earned: number[];
  upkeep: number[];
  wishes: number[];
  /** Album pages at the end of each day. */
  pages: number[];
  /** Strength of the three best friends, every tenth day. */
  strength: Record<number, number>;
  refused: Partial<Record<GameErrorCode, number>>;
}

const add = (list: number[], day: number, amount: number): void => {
  list[day] = (list[day] ?? 0) + amount;
};

export class ModelPlayer {
  readonly content: GameContent;
  readonly habit: Habit;
  readonly id: string;
  readonly tz: number;
  state: PlayerState;
  now: number;
  /** 1 = first day. */
  day = 0;
  outside: OutingNote['kind'] = 'walk';
  readonly diary: Diary = {
    outings: [],
    firstGlowUp: null,
    stages: {},
    quests: {},
    globes: {},
    tries: {},
    won: {},
    earned: [],
    upkeep: [],
    wishes: [],
    pages: [],
    strength: {},
    refused: {},
  };
  /** Decides what this child does. The game has its own dice. */
  readonly dice: Rng;
  /** Some children keep everybody, others send the third twin home. */
  readonly tidy: boolean;
  /** Active time that has not been reported to the rules yet. */
  private idleMs = 0;

  /** `saved`: somebody who has played before goes on from there. Without it a new child chooses its first friend. */
  constructor(
    content: GameContent,
    habit: Habit,
    id: string,
    start: number,
    tz: number,
    guest: boolean,
    saved?: PlayerState,
  ) {
    this.content = content;
    this.habit = habit;
    this.id = id;
    this.tz = tz;
    this.now = start;
    this.dice = new Rng([...id].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 7));
    this.tidy = this.dice.chance(0.5);
    this.state = saved ?? newPlayer(content, { id, now: start, guest, profile: { ageBand: habit.ageBand } });
    if (saved) return;
    this.run({ type: 'starter.choose', speciesId: this.dice.pick(content.starters) });
    const { radiusM, gentle } = habit;
    if (radiusM || gentle)
      this.run({ type: 'safety.update', patch: { ...(radiusM ? { radiusM } : {}), ...(gentle ? { gentle } : {}) } });
  }

  /** Sends a command. null when the rules refuse it, which an app that shows the right buttons rarely sees. */
  run(cmd: Command): GameEvent[] | null {
    const parent = cmd.type === 'safety.update';
    const r = execute(this.state, cmd, {
      now: this.now,
      tz: this.tz,
      content: this.content,
      ...(parent ? { parent } : {}),
    });
    if (!r.ok) {
      this.diary.refused[r.error] = (this.diary.refused[r.error] ?? 0) + 1;
      return null;
    }
    this.state = r.state;
    for (const e of r.events) this.note(e);
    return r.events;
  }

  private note(e: GameEvent): void {
    const { diary: d, day } = this;
    if (e.type === 'wallet' && e.currency === 'buttons') {
      if (e.amount > 0) add(d.earned, day, e.amount);
      else add(e.reason.startsWith('shop:') && this.isWish(e.reason.slice(5)) ? d.wishes : d.upkeep, day, -e.amount);
    }
    if (e.type === 'glowup') d.firstGlowUp ??= this.outingNumber();
    if (e.type === 'stage.cleared') d.stages[e.stage] = this.outingNumber();
    if (e.type === 'quest.done') d.quests[e.id] ??= this.outingNumber();
    if (e.type === 'realm.cleared') d.globes[e.realm] = day;
    if (e.type === 'match.result') {
      d.tries[e.stage] = (d.tries[e.stage] ?? 0) + 1;
      if (e.won) d.won[e.stage] = (d.won[e.stage] ?? 0) + 1;
    }
    if (e.type !== 'outing.ended') return;
    const { meters, activeMs, purified, newPages } = e.outing;
    d.outings.push({ day, meters, minutes: activeMs / MINUTE, helped: purified.length, newPages, kind: this.outside });
  }

  /** The running outing, or the one that has just ended. Short visits to somebody who waits do not count. */
  private outingNumber(): number {
    const ended = this.diary.outings.filter((o) => o.kind !== 'visit').length;
    return this.state.outing && this.outside !== 'visit' ? ended + 1 : ended;
  }

  /** Looks and dream pots are wishes that a family saves for. Treats and helpers belong to a normal week. */
  private isWish(offer: string): boolean {
    return !!this.content.offerById.get(offer)?.grants.some((g) => g.type === 'cosmetic' || g.type === 'pot');
  }

  /** Time passes while somebody plays. */
  spend(seconds: number): void {
    this.now += seconds * 1000;
    this.idleMs += seconds * 1000;
    if (this.idleMs >= 2 * MINUTE) this.report();
  }

  report(): void {
    while (this.idleMs > 0) {
      const activeMs = Math.min(this.idleMs, 2 * MINUTE);
      this.idleMs -= activeMs;
      this.run({ type: 'tick', activeMs });
    }
  }

  chance(p: number): boolean {
    return this.dice.chance(p);
  }

  /** A mini game: sometimes better, sometimes worse. */
  score(): number {
    return Math.min(1, Math.max(0, this.habit.skill + this.dice.range(-0.25, 0.25)));
  }

  species(id: string): Species {
    return this.content.speciesById.get(id)!;
  }

  met(id: string): boolean {
    return !!this.state.album[id]?.purified;
  }

  /** Goals that are still open: the stage, its stars, the quests of the day, the week and the festival. */
  goals(): Objective[] {
    const open = (list: readonly Objective[], values: readonly number[]): Objective[] =>
      list.filter((o, i) => (values[i] ?? 0) < targetOf(o));
    const stage = this.stage();
    return [
      ...(stage
        ? [...open(stage.def.goals, stage.progress.goals), ...open(stage.def.bonus ?? [], stage.progress.bonus)]
        : []),
      ...allQuests(this.state).flatMap((q) => (questDone(q) ? [] : [q.objective])),
    ];
  }

  /** How much would this family like to meet it? 3 = a new page, 2 = useful, 1 = always nice. */
  interest(speciesId: string, ring: Ring, goals: readonly Objective[]): number {
    const s = this.species(speciesId);
    if (!this.met(speciesId)) return 3;
    const wanted = goals.some(
      (o) =>
        (o.kind === 'purify' &&
          !!(o.element ?? o.mood ?? o.ring ?? o.rarity ?? o.speciesId ?? o.eventId) &&
          matchesPurify(o, s, ring)) ||
        (o.kind === 'ribbon' && o.seal === s.seal) ||
        (o.kind === 'feeling' && o.mood === s.mood),
    );
    return wanted ? 2 : s.rarity === 'common' ? 1 : 1.5;
  }

  /** What the path shows: the open stage, and whether its Cheer-Off can start. */
  nextStep(): string {
    const stage = this.stage();
    return stage ? `${stage.def.id} ${matchOpen(this.state, stage.def, stage.progress)}` : '';
  }

  /** The open stage with its progress. null when the globe is finished. */
  stage(): { def: StageDef; progress: StageProgress } | null {
    const def = currentStage(this.state, this.content);
    return def && { def, progress: peekStage(this.state, this.content.realmById.get(this.state.realm)!, def) };
  }
}
