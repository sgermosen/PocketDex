/**
 * Plays for the demo family like somebody who likes the game: walks, stops for everybody who passes by, listens to
 * their feelings, looks after pots and quests. It has only what a phone has, a state and the rules, and leaves the
 * same queue of commands behind.
 */
import { randomUUID } from 'node:crypto';
import type { Command, GameContent, GameEvent, MatchAction, PlayerState, QueuedCommand } from '@game/core';
import {
  allQuests,
  autoAction,
  charmEffect,
  createMatch,
  currentStage,
  execute,
  MINUTE,
  playMatch,
  questDone,
  soloSetup,
} from '@game/core';

const SECOND = 1_000;

export interface DemoSpec {
  state: PlayerState;
  content: GameContent;
  now: number;
  /** Minutes to add to UTC. */
  tz: number;
  parent: boolean;
  /** Metres per minute. */
  pace: number;
  /** 0-1: how well charms are thrown and cheers are timed. */
  skill: number;
}

export class DemoPlayer {
  state: PlayerState;
  now: number;
  readonly queue: QueuedCommand[] = [];
  private readonly spec: DemoSpec;
  private tickedAt: number;

  constructor(spec: DemoSpec) {
    this.spec = spec;
    this.state = spec.state;
    this.now = spec.now;
    this.tickedAt = spec.now;
  }

  /** Runs a command when the rules allow it. Otherwise nothing happens, as with a grey button in the app. */
  private do(cmd: Command, takes = 2 * SECOND): GameEvent[] | null {
    const { content, tz, parent } = this.spec;
    this.now += takes;
    const result = execute(this.state, cmd, { now: this.now, tz, content, parent });
    if (!result.ok) return null;
    this.state = result.state;
    this.queue.push({ id: randomUUID(), at: this.now, tz, cmd });
    return result.events;
  }

  private tick(): void {
    this.do({ type: 'tick', activeMs: Math.min(2 * MINUTE, this.now - this.tickedAt) }, 0);
    this.tickedAt = this.now;
  }

  /** One trip around the block, from the handshake to the campfire. */
  outing(minutes: number): void {
    this.tick();
    if (!this.state.flags.starter)
      this.do({ type: 'starter.choose', speciesId: this.spec.content.starters[0]! }, 30 * SECOND);
    this.tendGarden();
    this.do({ type: 'outing.start', together: true });
    for (let i = 0; i < minutes && this.state.outing && !this.state.outing.sunset; i++) {
      this.do({ type: 'walk', meters: this.spec.pace, ms: MINUTE, mode: 'steps', ring: i % 3 === 2 ? 1 : 0 }, MINUTE);
      if (this.state.walkWell) this.do({ type: 'well.open', at: { kind: 'walkby' } });
      for (const { id } of this.state.personal) this.meet(id);
      this.tick();
    }
    this.chooseHelpers();
    this.cheerOff();
    this.collect();
    this.do({ type: 'outing.end' });
    this.tendGarden();
  }

  private meet(id: string): void {
    const { content, skill } = this.spec;
    if (!this.do({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' }, 5 * SECOND)) return;
    const species = content.speciesById.get(this.state.encounter!.speciesId)!;
    this.do({ type: 'purify.feeling', guess: species.mood }, 6 * SECOND);
    while (this.state.encounter?.phase === 'soothe') {
      const { charms } = this.state.encounter;
      const charm = charms.find((c) => charmEffect(c, species.element) === 'soft') ?? charms[0]!;
      if (!this.do({ type: 'purify.round', charm, score: skill }, 8 * SECOND)) break;
    }
    if (this.state.encounter?.phase === 'ribbon')
      this.do({ type: 'purify.seal', quality: skill, duet: true }, 6 * SECOND);
  }

  private tendGarden(): void {
    const { itemById } = this.spec.content;
    for (const { id, seed } of this.state.pots) {
      if (seed && !this.do({ type: 'pot.open', pot: id })) continue;
      const named = this.state.seedBox[0];
      const mystery = Object.keys(this.state.bag).find((item) => itemById.get(item)?.kind === 'seed');
      if (named) this.do({ type: 'pot.plant', pot: id, seedId: named.id });
      else if (mystery) this.do({ type: 'pot.plant', pot: id, item: mystery });
    }
  }

  private chooseHelpers(): void {
    const best = Object.values(this.state.creatures).sort((a, b) => b.level - a.level || b.love - a.love);
    if (best[0]) this.do({ type: 'creature.buddy', uid: best[0].uid });
    this.do({ type: 'creature.team', uids: best.slice(0, 3).map((c) => c.uid) });
    for (const { uid } of best.slice(0, 3)) this.do({ type: 'creature.level', uid });
  }

  /** The Cheer-Off of the next stage, when it is one. */
  private cheerOff(): void {
    const { content, skill } = this.spec;
    const stage = currentStage(this.state, content);
    if (!stage?.match || !this.state.team.length) return;
    const setup = soloSetup(this.state, stage.match, stage.id);
    const actions: MatchAction[] = [];
    for (let match = createMatch(setup, content); match.status === 'running'; ) {
      const action = autoAction(match, 0, skill);
      const next = action && playMatch(match, action);
      if (!next) return;
      actions.push(action);
      match = next.match;
    }
    this.do({ type: 'match.finish', stage: stage.id, seed: setup.seed, actions }, 3 * MINUTE);
    this.tick();
  }

  private collect(): void {
    for (const quest of allQuests(this.state))
      if (questDone(quest) && !quest.claimed) this.do({ type: 'quest.claim', id: quest.id });
  }
}
