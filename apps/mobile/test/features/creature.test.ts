import { content } from '@game/content';
import type { Clock, Creature, PlayerState } from '@game/core';
import { BALANCE, cleanPetName, execute, levelCost, newPlayer } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { GlowStep } from '../../src/features/creature/care.ts';
import {
  bigStep,
  eatenToday,
  glowSteps,
  letGo,
  levelStep,
  teamInstead,
  teamWith,
  treatsFor,
} from '../../src/features/creature/care.ts';
import { middleBeside, mouthReach } from '../../src/features/creature/mouth.ts';
import { namesOf, surprise } from '../../src/features/creature/names.ts';
import { createRest } from '../../src/features/creature/rest.ts';

const at = (time: string): Clock => ({ now: Date.parse(`${time}Z`), tz: 0 });
const NOON = at('2026-05-25T15:00');
const RICH = { thread: 5_000, buttons: 5_000 };

const friend = (speciesId: string, patch: Partial<Creature> = {}): Creature => ({
  uid: speciesId,
  speciesId,
  level: 3,
  love: 0,
  prismatic: false,
  size: 'normal',
  metAt: 1,
  metRealm: 'cozy-hollow',
  origin: 'walkby',
  buddyMeters: 0,
  sinceGlowUp: 0,
  ...patch,
});
const player = (friends: Creature[], patch: Partial<PlayerState> = {}): PlayerState => ({
  ...newPlayer(content, { id: 'p1', now: NOON.now, guest: true }),
  creatures: Object.fromEntries(friends.map((one) => [one.uid, one])),
  ...patch,
});
const twoHearts = BALANCE.creature.hearts[1]!;

describe('treats', () => {
  const soxolo = content.speciesById.get('soxolo')!;

  it('are only those that are there, and the favourite lies in front', () => {
    const bag = { marshmallow: 2, 'cheese-moon': 1, blueberry: 0, 'wind-chime': 3, gone: 4 };
    expect(
      treatsFor({ bag }, soxolo, content).map(({ item, count, favourite }) => [item.id, count, favourite]),
    ).toEqual([
      ['cheese-moon', 1, true],
      ['marshmallow', 2, false],
    ]);
    expect(treatsFor({ bag: {} }, soxolo, content)).toEqual([]);
  });

  it('of yesterday are forgotten at midnight, without any command', () => {
    let state = player([friend('soxolo')], { bag: { marshmallow: 4 } });
    const late = at('2026-05-25T23:58');
    for (let i = 1; i <= 3; i++) {
      const result = execute(
        state,
        { type: 'creature.feed', uid: 'soxolo', item: 'marshmallow' },
        { ...late, content },
      );
      if (!result.ok) throw new Error(result.error);
      state = result.state;
      expect(eatenToday(state.creatures.soxolo!, late)).toBe(i);
    }
    expect(eatenToday(state.creatures.soxolo!, at('2026-05-26T00:01'))).toBe(0);
    expect(eatenToday(friend('soxolo'), NOON)).toBe(0);
  });
});

describe('the next level', () => {
  it('is free to take when everything is there, and trying it changes nothing', () => {
    const state = player([friend('soxolo')], { wallet: RICH });
    const before = structuredClone(state);
    expect(levelStep(state, state.creatures.soxolo!, content, NOON)).toEqual({ cost: levelCost(3), refusal: null });
    expect(state).toEqual(before);
  });

  it('says how much is missing of each', () => {
    const cost = levelCost(3);
    const wallet = { thread: cost.thread - 30, buttons: cost.buttons + 5 };
    const state = player([friend('soxolo')], { wallet });
    expect(levelStep(state, state.creatures.soxolo!, content, NOON)).toEqual({
      cost,
      refusal: 'notEnoughMoney',
      missing: { thread: 30, buttons: 0 },
    });
  });

  it('says from which keeper level it goes on, and there it really does', () => {
    for (const level of [7, 8, 9, 20, 29]) {
      const one = friend('soxolo', { level });
      const state = player([one], { wallet: RICH, level: 1 });
      const { refusal, keeperLevel } = levelStep(state, one, content, NOON);
      expect(refusal, `level ${level}`).toBe('locked');
      expect(levelStep({ ...state, level: keeperLevel! }, one, content, NOON).refusal).toBeNull();
      expect(levelStep({ ...state, level: keeperLevel! - 1 }, one, content, NOON).refusal).toBe('locked');
    }
  });

  it('comes to an end at the very top', () => {
    const one = friend('soxolo', { level: BALANCE.creature.maxLevel });
    expect(levelStep(player([one], { wallet: RICH, level: 40 }), one, content, NOON)).toMatchObject({
      refusal: 'lifetimeCap',
    });
  });
});

describe('the Glow-Up', () => {
  const steps = (one: Creature, clock = NOON, patch: Partial<PlayerState> = {}): GlowStep[] | null =>
    glowSteps(player([one], patch), one, content, clock);
  const last = (one: Creature, clock = NOON, patch: Partial<PlayerState> = {}): GlowStep =>
    steps(one, clock, patch)!.at(-1)!;

  it('asks for hearts and thread', () => {
    expect(
      steps(friend('soxolo', { love: BALANCE.creature.hearts[0]! }), NOON, { wallet: { thread: 90, buttons: 0 } }),
    ).toEqual([
      { kind: 'hearts', have: 1, need: 2, ok: false },
      { kind: 'thread', have: 90, need: 120, ok: false },
    ]);
    expect(steps(friend('soxolo', { love: twoHearts }), NOON, { wallet: RICH })!.map(({ ok }) => ok)).toEqual([
      true,
      true,
    ]);
  });

  it('asks for a keepsake', () => {
    const one = friend('mudumpling');
    expect(last(one)).toEqual({ kind: 'item', item: 'acorn-crown', have: 0, need: 1, ok: false });
    expect(last(one, NOON, { bag: { 'acorn-crown': 1 } })).toMatchObject({ have: 1, ok: true });
  });

  it('asks for the evening, which begins at five', () => {
    const one = friend('escargogo');
    expect(last(one, at('2026-05-25T16:59'))).toEqual({ kind: 'night', have: 0, need: 1, ok: false });
    expect(last(one, at('2026-05-25T17:00'))).toEqual({ kind: 'night', have: 1, need: 1, ok: true });
  });

  it('asks for the day, which ends at five', () => {
    const one = friend(content.species.find(({ glowUp }) => glowUp?.when === 'day')!.id);
    expect(last(one, at('2026-05-25T16:59'))).toMatchObject({ kind: 'day', ok: true });
    expect(last(one, at('2026-05-25T17:00'))).toMatchObject({ kind: 'day', ok: false });
  });

  it('asks for a kilometre side by side', () => {
    expect(last(friend('zucchinini', { sinceGlowUp: 420 }))).toEqual({
      kind: 'walked1km',
      have: 420,
      need: 1_000,
      ok: false,
    });
    expect(last(friend('zucchinini', { sinceGlowUp: 1_000 }))).toMatchObject({ ok: true });
  });

  it('for two is always possible: the second thumb is asked on its own screen', () => {
    expect(last(friend('pieceful'))).toEqual({ kind: 'together', have: 1, need: 1, ok: true });
  });

  it('does not exist for those who are exactly right', () => {
    expect(steps(friend('yawnder'))).toBeNull();
  });

  it('knows a picture and a sentence for every wish of the content', () => {
    const t = createTranslator('en');
    const kinds = new Set(content.species.flatMap(({ id }) => (steps(friend(id)) ?? []).map(({ kind }) => kind)));
    expect([...kinds].sort()).toEqual(['day', 'hearts', 'item', 'night', 'thread', 'together', 'walked1km']);
    for (const kind of kinds) expect(t.has(`creature.glow.how.${kind}`), kind).toBe(true);
  });

  it('is the big step before the level, and the level before nothing', () => {
    const one = friend('soxolo', { love: twoHearts });
    expect(bigStep(player([one], { wallet: RICH }), one, content, NOON)).toBe('glowUp');
    const cold = friend('soxolo');
    expect(bigStep(player([cold], { wallet: RICH }), cold, content, NOON)).toBe('level');
    expect(bigStep(player([cold], { wallet: { thread: 0, buttons: 0 } }), cold, content, NOON)).toBeNull();
  });
});

describe('sending home', () => {
  const all = [friend('soxolo'), friend('pieceful', { level: 5 })];
  const free = player(all, { buddy: null, team: [] });

  it.each([
    ['favourite', { creatures: { ...free.creatures, soxolo: { ...all[0]!, favourite: true } } }],
    ['buddy', { buddy: 'soxolo' }],
    ['team', { team: ['pieceful', 'soxolo'] }],
    ['last', { creatures: { soxolo: all[0]! } }],
  ] as const)('is not possible for: %s, and the rules say the same', (why, patch) => {
    const state = { ...free, ...patch } as PlayerState;
    expect(letGo(state, 'soxolo', content).why).toBe(why);
    expect(execute(state, { type: 'creature.release', uids: ['soxolo'] }, { ...NOON, content })).toMatchObject({
      ok: false,
      error: 'forbidden',
    });
  });

  it('promises exactly the thread that the rules give', () => {
    const { why, thread } = letGo(free, 'pieceful', content);
    expect(why).toBeNull();
    const result = execute(free, { type: 'creature.release', uids: ['pieceful'] }, { ...NOON, content });
    expect(result.ok && result.state.wallet.thread - free.wallet.thread).toBe(thread);
  });
});

describe('the team', () => {
  it('takes a new one at its end, lets one go, and asks when three are there', () => {
    expect(teamWith(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    expect(teamWith(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(teamWith(['a', 'b', 'c'], 'd')).toBeNull();
    expect(teamInstead(['a', 'b', 'c'], 'b', 'd')).toEqual(['a', 'd', 'c']);
  });
});

describe('names', () => {
  it.each(['en', 'es'])('in %s are 48 different ones that the rules accept', (language) => {
    const names = namesOf(createTranslator(language)('creature.names'));
    expect(names).toHaveLength(48);
    expect(new Set(names).size).toBe(48);
    expect(names.filter((name) => cleanPetName(name) !== name)).toEqual([]);
  });

  it('are never the same twice in a row when the dice are thrown', () => {
    const names = ['Biscuit', 'Noodle', 'Button'];
    for (let seed = 0; seed < 20; seed++) expect(surprise(names, 'Noodle', seed)).not.toBe('Noodle');
    expect(new Set([0, 1, 2, 3].map((seed) => surprise(names, 'Soxolo', seed)))).toEqual(new Set(names));
  });
});

describe('the mouth', () => {
  const wide = { left: 0, top: 200, width: 390, height: 300 };
  it('is in the middle, and beside two columns of buttons where the middle is low', () => {
    expect(middleBeside(wide, false)).toEqual({ x: 195, y: 350 });
    expect(middleBeside({ ...wide, width: 320, height: 160 }, false)).toEqual({ x: 92, y: 280 });
    expect(middleBeside({ ...wide, width: 320, height: 160 }, true)).toEqual({ x: 228, y: 280 });
  });
  it('is as large as a child aims, and larger on a tablet', () => {
    expect(mouthReach(320)).toBe(110);
    expect(mouthReach(390)).toBe(110);
    expect(mouthReach(820)).toBe(164);
  });
});

describe('the rest after a new level', () => {
  it('swallows all touches that a busy phone hands over too late, and then lasts for its time', () => {
    let now = 0;
    let picture = (): void => {};
    const rest = createRest(
      1_000,
      () => now,
      (then) => {
        picture = then;
      },
    );
    expect(rest.lasts()).toBe(false);
    rest.begin();
    // two more touches came 90 ms after each other, but the phone was busy with the new page for a second and a half
    now = 1_500;
    expect(rest.lasts()).toBe(true);
    now = 1_510;
    picture();
    expect(rest.lasts()).toBe(true);
    now = 2_505;
    expect(rest.lasts()).toBe(true);
    now = 2_510;
    expect(rest.lasts()).toBe(false);
  });
});
