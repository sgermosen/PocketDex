/** Plays with the real engine: a clock, a player and short words for long commands. */
import type {
  Command,
  Ctx,
  GameContent,
  GameErrorCode,
  GameEvent,
  MatchAction,
  PlayerState,
  Profile,
} from '../../src/index.ts';
import {
  addCreature,
  autoAction,
  charmEffect,
  createMatch,
  DAY,
  execute,
  MINUTE,
  newPlayer,
  playMatch,
  soloSetup,
} from '../../src/index.ts';
import { toy } from './toy-content.ts';

/** A Wednesday afternoon in autumn, far away from festivals and quiet hours. */
export const WEDNESDAY = Date.parse('2026-10-14T14:00:00Z');

export interface PlayOptions {
  content?: GameContent;
  now?: number | string;
  tz?: number;
  guest?: boolean;
  id?: string;
  profile?: Partial<Profile>;
}

type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

export class Play {
  content: GameContent;
  now: number;
  tz: number;
  parent = false;
  /** Has a family account with a confirmed address. */
  confirmed = false;
  state: PlayerState;
  /** Everything that happened since the last look at it. */
  log: GameEvent[] = [];
  /** Commands with their time, for replays. */
  readonly tape: Array<{ cmd: Command; ctx: Omit<Ctx, 'content'> }> = [];

  constructor(options: PlayOptions = {}) {
    this.content = options.content ?? toy;
    this.now = typeof options.now === 'string' ? Date.parse(options.now) : (options.now ?? WEDNESDAY);
    this.tz = options.tz ?? 0;
    this.state = newPlayer(this.content, {
      id: options.id ?? 'player',
      now: this.now,
      guest: options.guest ?? true,
      ...(options.profile ? { profile: options.profile } : {}),
    });
  }

  get ctx(): Ctx {
    const { now, tz, content, parent, confirmed } = this;
    return { now, tz, content, ...(parent ? { parent } : {}), ...(confirmed ? { confirmed } : {}) };
  }

  /** Runs a command that has to work. */
  run(cmd: Command): GameEvent[] {
    const r = execute(this.state, cmd, this.ctx);
    if (!r.ok) throw new Error(`${cmd.type}: ${r.error} (${r.message})`);
    const { content: _, ...when } = this.ctx;
    this.tape.push({ cmd, ctx: when });
    this.state = r.state;
    this.log.push(...r.events);
    return r.events;
  }

  /** Runs a command that has to be refused, and proves that nothing changed. */
  refused(cmd: Command): GameErrorCode | 'accepted' {
    const before = JSON.stringify(this.state);
    const r = execute(this.state, cmd, this.ctx);
    if (JSON.stringify(this.state) !== before) throw new Error('A refused command changed the state');
    return r.ok ? 'accepted' : r.error;
  }

  /** A grown-up sends this one. */
  asParent(cmd: Command): GameEvent[] {
    this.parent = true;
    try {
      return this.run(cmd);
    } finally {
      this.parent = false;
    }
  }

  /** The server tells what the others did for the family quest. */
  family(others: number, number = this.state.quests.familyNumber): GameEvent[] {
    return this.run({ type: 'sys.family', number, week: this.state.quests.familyWeek, others });
  }

  wait(ms: number): this {
    this.now += ms;
    return this;
  }

  tick(activeMs = 0): GameEvent[] {
    return this.run({ type: 'tick', activeMs });
  }

  /** Ready to walk: first friend chosen, outing started. */
  outside(together = false): this {
    if (!this.state.flags.starter) this.run({ type: 'starter.choose', speciesId: this.content.starters[0]! });
    // most stories are about something else: here a grown-up has allowed the child to start alone
    if (!together && this.state.safety.requireHandshake) {
      this.asParent({ type: 'safety.update', patch: { requireHandshake: false } });
    }
    this.run({ type: 'outing.start', together });
    return this;
  }

  /** Walks at 1.2 metres per second. */
  walk(meters: number, more: Partial<Extract<Command, { type: 'walk' }>> = {}): GameEvent[] {
    const ms = Math.ceil((meters / 1.2) * 1000);
    this.wait(ms);
    return this.run({ type: 'walk', meters, ms, mode: 'steps', ring: 0, ...more });
  }

  /** Changes the state behind the back of the rules, to set a scene. */
  set(change: (s: PlayerState) => void): this {
    const copy = JSON.parse(JSON.stringify(this.state)) as PlayerState;
    change(copy);
    this.state = copy;
    return this;
  }

  /** Puts something into the bag. */
  has(item: string, qty = 1): this {
    return this.set((s) => void (s.bag[item] = (s.bag[item] ?? 0) + qty));
  }

  /** Adds a friend and returns its uid. */
  friend(speciesId: string, more: { level?: number; love?: number } = {}): string {
    let uid = '';
    this.set((s) => {
      uid = addCreature(s, { speciesId, origin: 'wild', realm: s.realm, now: this.now, ...more }).uid;
      s.album[speciesId] ??= { seen: 1, purified: 1, prismatic: 0 };
    });
    return uid;
  }

  /** Places a creature next to the player and returns its id. */
  visitor(speciesId: string, more: Partial<PlayerState['personal'][number]> = {}): string {
    const id = `test-${this.state.personal.length}-${this.state.seq}`;
    this.set((s) => {
      s.personal.push({
        id,
        speciesId,
        kind: 'walkby',
        ring: 0,
        prismatic: false,
        size: 'normal',
        placeSeed: 1,
        bornAt: this.now,
        expiresAt: this.now + 12 * MINUTE,
        ...more,
      });
    });
    return id;
  }

  meet(speciesId: string, more: Partial<PlayerState['personal'][number]> = {}): GameEvent[] {
    const id = this.visitor(speciesId, more);
    return this.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
  }

  /** The charm of this round with the wanted effect, if it is on the table. */
  charm(effect: 'soft' | 'plain' | 'prickly') {
    const e = this.state.encounter!;
    const { element } = this.content.speciesById.get(e.speciesId)!;
    return e.charms.find((c) => charmEffect(c, element) === effect);
  }

  /** Clears the Mist of the running encounter like somebody who understands it. */
  soothe({ score = 0.7, duet = false } = {}): GameEvent[] {
    const start = this.log.length;
    const { mood } = this.content.speciesById.get(this.state.encounter!.speciesId)!;
    if (this.state.encounter!.phase === 'feel') this.run({ type: 'purify.feeling', guess: mood });
    while (this.state.encounter?.phase === 'soothe')
      this.run({ type: 'purify.round', charm: this.charm('soft')!, score });
    this.run({ type: 'purify.seal', quality: 0.8, ...(duet ? { duet } : {}) });
    return this.log.slice(start);
  }

  /** Meets and helps one creature from start to end. */
  help(speciesId: string, more: Partial<PlayerState['personal'][number]> = {}): GameEvent[] {
    this.meet(speciesId, more);
    return this.soothe();
  }

  events<T extends GameEvent['type']>(type: T): Array<EventOf<T>> {
    return this.log.filter((e): e is EventOf<T> => e.type === type);
  }

  toNextDay(): this {
    return this.wait(DAY);
  }
}

export const only = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T): Array<EventOf<T>> =>
  events.filter((e): e is EventOf<T> => e.type === type);

/**
 * Plays the open Cheer-Off of a stage like somebody with this much rhythm, and returns the whole action log with the
 * hearts of the team at the beginning, like the screen.
 */
export function cheerOff(p: Play, stageId: string, skill = 0.7): Extract<Command, { type: 'match.finish' }> {
  const def = p.content.realms.flatMap((r) => r.stages).find((s) => s.id === stageId)!;
  const setup = soloSetup(p.state, def.match!, stageId);
  let match = createMatch(setup, p.content);
  const actions: MatchAction[] = [];
  while (match.status === 'running') {
    const action = autoAction(match, 0, skill)!;
    actions.push(action);
    match = playMatch(match, action)!.match;
  }
  const hearts = setup.lanes[0]!.team.map((friend) => friend.hearts);
  return { type: 'match.finish', stage: stageId, seed: setup.seed, hearts, actions };
}
