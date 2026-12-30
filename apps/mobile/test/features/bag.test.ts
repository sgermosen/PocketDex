import { content } from '@game/content';
import type { Clock, Command, GameContent, ItemDef, PlayerState, Result } from '@game/core';
import {
  BALANCE,
  currentStage,
  execute,
  FREE_RIDE_FLAG,
  HOUR,
  lightCap,
  MINUTE,
  newPlayer,
  peekStage,
  targetOf,
} from '@game/core';
import { describe, expect, it } from 'vitest';
import { POCKET_OF, POCKETS, pocketsOf } from '../../src/features/bag/pockets.ts';
import type { Step } from '../../src/features/bag/use.ts';
import { friendsOf, openMetres, runningOf, stepFor } from '../../src/features/bag/use.ts';

const at = (time: string): Clock => ({ now: Date.parse(`${time}Z`), tz: 0 });
const MAY = at('2026-05-25T15:00');
const item = (id: string): ItemDef => content.itemById.get(id)!;

const run = (state: PlayerState, command: Command, clock = MAY): Result =>
  execute(state, command, { ...clock, content });
const must = (state: PlayerState, command: Command, clock = MAY): PlayerState => {
  const result = run(state, command, clock);
  if (!result.ok) throw new Error(`${command.type}: ${result.error}`);
  return result.state;
};
/** Everything there is, twice, and light that is missing. */
function full(patch: Partial<PlayerState> = {}): PlayerState {
  const fresh = must(newPlayer(content, { id: 'p1', now: MAY.now, guest: true, profile: { ageBand: 'adult' } }), {
    type: 'flag',
    key: 'ui:bag',
    value: 1,
  });
  const bag = Object.fromEntries(content.items.map(({ id }) => [id, 2]));
  return { ...fresh, bag, light: { ...fresh.light, current: 1 }, ...patch };
}
const befriend = (state: PlayerState, ...species: string[]): PlayerState =>
  must(state, {
    type: 'sys.grant',
    grants: species.map((speciesId) => ({ type: 'creature', speciesId })),
    reason: 'test',
  });
const uidOf = (state: PlayerState, speciesId: string): string =>
  Object.values(state.creatures).find((one) => one.speciesId === speciesId)!.uid;
const outside = (state: PlayerState): PlayerState => must(state, { type: 'outing.start', together: false });
const sunset = (state: PlayerState): PlayerState => ({ ...state, outing: { ...state.outing!, sunset: true } });
const step = (state: PlayerState, id: string, clock = MAY): Step => stepFor(state, content, item(id), clock);
const said = (next: Step): string => (next.do === 'wait' ? next.why : next.do);

describe('the pockets', () => {
  it('hold everything there is exactly once, in the order of the content', () => {
    const pockets = pocketsOf(full(), content);
    expect(pockets.map(({ id }) => id)).toEqual(POCKETS.map(({ id }) => id));
    const keys = pockets.flatMap(({ things }) => things.map(({ key }) => key));
    expect(keys).toHaveLength(content.items.length);
    expect(new Set(keys)).toEqual(new Set(content.items.map(({ id }) => id)));
    for (const { things } of pockets) {
      const order = things.map(({ key }) => content.items.findIndex(({ id }) => id === key));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
    expect(Object.keys(POCKET_OF).sort()).toEqual([...new Set(content.items.map(({ kind }) => kind))].sort());
  });

  it('are left out when they are empty, and so is what this version does not know', () => {
    expect(pocketsOf({ bag: { 'wind-chime': 0, tomorrow: 3 }, seedBox: [] }, content)).toEqual([]);
    const seedBox = [
      { id: 's1', speciesId: 'soxolo', meters: 800 },
      { id: 's2', speciesId: 'nobody-yet', meters: 800 },
    ];
    expect(pocketsOf({ bag: { 'seed-small': 2, tomorrow: 1 }, seedBox }, content)).toMatchObject([
      {
        id: 'seeds',
        things: [
          { key: 'seed-small', count: 2 },
          { key: 'seed:s1', count: 1 },
        ],
      },
    ]);
  });
});

describe('what a thing can do now', () => {
  const friends = befriend(full(), 'snoozle', 'plumpo');
  const walking = outside(friends);
  const states: Array<[string, PlayerState]> = [
    ['at home', friends],
    ['on a walk', walking],
    ['after sunset', sunset(walking)],
    [
      'while everything is running',
      ['wind-chime', 'looking-glass', 'picnic-blanket', 'story-lamp', 'silver-thimble'].reduce(
        (state, id) => must(state, { type: 'item.use', item: id }),
        walking,
      ),
    ],
    ['on a walk with a full lantern', { ...walking, light: { ...walking.light, current: lightCap(walking) } }],
  ];

  it.each(states)('%s, nothing is refused that was offered', (_, state) => {
    for (const { id, kind } of content.items) {
      const next = step(state, id);
      const use: Command = { type: 'item.use', item: id };
      if (next.do === 'use' || next.do === 'ask') expect(run(state, use).ok, id).toBe(true);
      if (next.do === 'choose') {
        expect(next.guests.length, id).toBeGreaterThan(0);
        for (const guest of next.guests) expect(run(state, { ...use, guest }).ok, `${id} ${guest}`).toBe(true);
      }
      if (next.do === 'feed') expect(run(state, { type: 'creature.feed', uid: next.uid, item: id }).ok, id).toBe(true);
      if (next.do === 'plant') expect(run(state, { type: 'pot.plant', pot: 1, item: id }).ok, id).toBe(true);
      // what the rules would do is never kept back
      if (next.do === 'wait' && kind !== 'glowup') expect(run(state, use).ok, id).toBe(false);
      if (next.do === 'wait') expect(['gone', 'later'], id).not.toContain(next.why);
    }
  });

  it('says why something stays inside', () => {
    const why = (state: PlayerState, id: string) => said(step(state, id));
    expect(why(friends, 'wind-chime')).toBe('walk');
    expect(why(friends, 'cloud-ride')).toBe('home');
    expect(why(friends, 'firefly-jar')).toBe('use');
    expect(why(states[4]![1], 'firefly-jar')).toBe('full');
    expect(why(sunset(walking), 'wind-chime')).toBe('sleepy');
    expect(why(states[3]![1], 'chime-frost')).toBe('running');
    expect(why(states[3]![1], 'wind-chime')).toBe('use');
    expect(why(full(), 'marshmallow')).toBe('nobody');
    expect(why(full(), 'moon-button')).toBe('keepsake');
    const enough = { ...walking, day: { ...walking.day, strollPurified: BALANCE.limits.strollPurifyPerDay } };
    expect(why(enough, 'cloud-ride')).toBe('sofa');
    expect(why(enough, 'memory-lantern')).toBe('sofa');
    let state = full();
    for (let i = 0; i < 2; i++) {
      state = must({ ...state, light: { ...state.light, current: 0 } }, { type: 'item.use', item: 'firefly-jar' });
      state = { ...state, bag: { ...state.bag, 'firefly-jar': 2 } };
    }
    expect(why(state, 'firefly-jar')).toBe('use');
    state = must({ ...state, light: { ...state.light, current: 0 } }, { type: 'item.use', item: 'firefly-jar' });
    expect(why(state, 'firefly-jar')).toBe('today');
    expect(why({ ...state, bag: {} }, 'sun-bottle')).toBe('gone');
  });

  it('sends nobody outside for a thing from the pocket for rainy days: families even pay for one of them', () => {
    const rainy = content.items.filter(({ kind }) => POCKET_OF[kind] === 'rainy');
    expect(rainy.length).toBeGreaterThan(1);
    for (const [name, state] of states)
      for (const { id } of rainy) expect(step(state, id), `${name}: ${id}`).not.toEqual({ do: 'wait', why: 'walk' });
    // and it is true: the lantern is awake, nobody has taken a step, and somebody can be greeted
    const home = must(states[4]![1], { type: 'item.use', item: 'cloud-ride' });
    const { id, speciesId } = home.personal.at(-1)!;
    const met = must(home, { type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
    expect(met.encounter).toMatchObject({ speciesId });
  });

  it('sends nobody to a globe that sleeps: it says good night as the globe does, and light needs no walk', () => {
    const { safety } = newPlayer(content, { id: 'p2', now: MAY.now, guest: true, profile: { ageBand: 'kid' } });
    const child = { ...friends, safety };
    const tired = { ...child, day: { ...child.day, activeMs: safety.dailyMinutes * MINUTE } };
    const moments: Array<[Step, PlayerState, Clock]> = [
      [{ do: 'wait', why: 'night' }, child, at('2026-05-25T20:30')],
      [{ do: 'wait', why: 'fullDay' }, tired, MAY],
      [{ do: 'wait', why: 'eclipse' }, child, at('2027-08-02T10:00')],
    ];
    const waiting = content.items.map(({ id }) => id).filter((id) => /^(walk|home)$/.test(said(step(child, id))));
    expect(waiting).toEqual(expect.arrayContaining(['wind-chime', 'cloud-ride', 'memory-lantern']));
    for (const [good, state, clock] of moments) {
      expect(run(state, { type: 'outing.start', together: true }, clock).ok, said(good)).toBe(false);
      for (const id of waiting) expect(step(state, id, clock), id).toEqual(good);
      expect(step(state, 'firefly-jar', clock), said(good)).toEqual({ do: 'use' });
    }
    // the next morning, and for a family that has no quiet hours
    expect(step(child, 'cloud-ride', at('2026-05-26T08:00'))).toEqual({ do: 'wait', why: 'home' });
    expect(step(friends, 'cloud-ride', at('2026-05-25T20:30'))).toEqual({ do: 'wait', why: 'home' });
  });

  it('sends nobody else while four are waiting at the door', () => {
    let state: PlayerState = walking;
    for (let i = 0; i < 2; i++) state = must(state, { type: 'item.use', item: 'memory-lantern' });
    expect(step({ ...state, bag: full().bag }, 'memory-lantern')).toEqual({ do: 'wait', why: 'today' });
    for (let i = 0; i < 2; i++) state = must(state, { type: 'item.use', item: 'cloud-ride' });
    state = { ...state, day: { ...state.day, uses: {} }, bag: full().bag };
    expect(step(state, 'cloud-ride')).toEqual({ do: 'wait', why: 'visitors' });
    expect(step(state, 'memory-lantern')).toEqual({ do: 'wait', why: 'visitors' });
  });

  it('asks before a key, with the metres of the gate, and not when there is none', () => {
    const stages = content.realms[0]!.stages;
    const index = stages.findIndex(({ goals }) => goals.some(({ kind }) => kind === 'walk'));
    const realm = content.realms[0]!.id;
    const there = {
      ...friends,
      realms: { ...friends.realms, [realm]: { ...friends.realms[realm]!, stage: index } },
    } as PlayerState;
    const stage = currentStage(there, content)!;
    const metres = stage.goals.reduce((sum, goal) => sum + (goal.kind === 'walk' ? targetOf(goal) : 0), 0);
    expect(metres).toBeGreaterThan(0);
    expect(step(there, 'lantern-key')).toEqual({ do: 'ask', metres });
    const open = must(there, { type: 'item.use', item: 'lantern-key' });
    // the key counts for this gate and nowhere else
    expect(open.stats.meters).toBe(there.stats.meters);
    const { goals } = peekStage(open, content.realms[0]!, stage);
    stage.goals.forEach((goal, i) => {
      if (goal.kind === 'walk') expect(goals[i]).toBe(targetOf(goal));
    });
    const bare: GameContent = {
      ...content,
      realmById: new Map([
        [
          realm,
          {
            ...content.realms[0]!,
            stages: stages.map((one) => ({
              ...one,
              goals: [stage.goals.find((g) => g.kind !== 'walk') ?? stage.goals[0]!],
            })),
          },
        ],
      ]),
    };
    if (stage.goals.some((g) => g.kind !== 'walk')) {
      expect(openMetres(there, bare)).toBe(0);
      expect(stepFor(there, bare, item('lantern-key'), MAY)).toEqual({ do: 'wait', why: 'gate' });
    }
  });

  it('shows the visitors of the new day after midnight', () => {
    const before = at('2026-05-25T23:50');
    const after = at('2026-05-26T00:01');
    const evening = must(friends, { type: 'outing.start', together: false }, before);
    const next = step(evening, 'cloud-ride', after);
    expect(next.do).toBe('choose');
    if (next.do !== 'choose') return;
    for (const guest of next.guests)
      expect(run(evening, { type: 'item.use', item: 'cloud-ride', guest }, after).ok, guest).toBe(true);
    expect(step(evening, 'cloud-ride', before)).not.toEqual(next);
  });

  it('takes the free ride of the week before a bought one', () => {
    const state = { ...walking, flags: { ...walking.flags, [FREE_RIDE_FLAG]: 1 } };
    expect(must(state, { type: 'item.use', item: 'cloud-ride' }).flags[FREE_RIDE_FLAG]).toBeUndefined();
  });
});

describe('a treat', () => {
  const loves = content.species.filter(
    ({ treat, stage, role }) => treat === 'marshmallow' && stage === 1 && role !== 'guardian',
  );
  const other = content.species.filter(({ treat }) => treat === 'popcorn')[0]!;
  const [first, second] = loves as [(typeof loves)[0], (typeof loves)[0]];

  it('goes to whoever loves it: the buddy, then the team, then the newest', () => {
    const state = befriend(full(), first.id, second.id, other.id);
    const [a, b, c] = [first.id, second.id, other.id].map((id) => uidOf(state, id)) as [string, string, string];
    const nobody = { ...state, buddy: null, team: [] };
    expect(step(nobody, 'marshmallow')).toEqual({ do: 'feed', uid: b });
    expect(step({ ...nobody, team: [c, a] }, 'marshmallow')).toEqual({ do: 'feed', uid: a });
    expect(step({ ...nobody, team: [a], buddy: b }, 'marshmallow')).toEqual({ do: 'feed', uid: b });
    // the buddy likes something else: the one who loves it comes first
    expect(step({ ...nobody, buddy: c }, 'marshmallow')).toEqual({ do: 'feed', uid: b });
  });

  it('that nobody loves goes to the closest friend', () => {
    const state = { ...befriend(full(), first.id, second.id), buddy: null, team: [] };
    const [a, b] = [uidOf(state, first.id), uidOf(state, second.id)];
    expect(step(state, 'popcorn')).toEqual({ do: 'feed', uid: b });
    expect(step({ ...state, buddy: a }, 'popcorn')).toEqual({ do: 'feed', uid: a });
    expect(friendsOf({ ...state, buddy: a }, content).map(({ uid }) => uid)).toEqual([a, b]);
  });
});

it('a keepsake belongs to the friend whose Glow-Up needs it', () => {
  const needs = content.species.find(({ glowUp }) => glowUp?.item)!;
  const state = befriend(full(), 'snoozle', needs.id);
  expect(step(state, needs.glowUp!.item!)).toEqual({ do: 'visit', uid: uidOf(state, needs.id) });
});

describe('helpers at work', () => {
  const walking = outside(full());
  it('run out while somebody walks and rest at home', () => {
    let state = must(walking, { type: 'item.use', item: 'chime-frost' });
    state = must(state, { type: 'item.use', item: 'looking-glass' });
    state = must(state, { type: 'item.use', item: 'silver-thimble' });
    expect(runningOf(state, content, MAY.now)).toMatchObject([
      { key: 'chime-frost', share: 1, resting: false },
      { key: 'looking-glass', share: 1, resting: false },
      { key: 'silver-thimble', share: 1, resting: false },
    ]);
    const later = { ...MAY, now: MAY.now + 10 * MINUTE };
    const home = must(state, { type: 'outing.end' }, later);
    const evening = runningOf(home, content, later.now + 3 * HOUR);
    expect(evening.map(({ key, resting }) => [key, resting])).toEqual([
      ['chime-frost', true],
      ['looking-glass', true],
      ['silver-thimble', true],
    ]);
    expect(evening[0]!.share).toBeCloseTo(2 / 3);
    expect(evening[1]!.share).toBeCloseTo(1 / 3);
    expect(runningOf(state, content, later.now + 6 * MINUTE).map(({ key }) => key)).toEqual([
      'chime-frost',
      'silver-thimble',
    ]);
  });

  it('two at once are one full ribbon', () => {
    const twice = [0, 1].reduce((state) => must(state, { type: 'item.use', item: 'wind-chime' }), walking);
    expect(runningOf(twice, content, MAY.now)).toMatchObject([{ key: 'wind-chime', share: 1 }]);
    expect(runningOf(twice, content, MAY.now + 45 * MINUTE)[0]!.share).toBeCloseTo(0.5);
  });
});
