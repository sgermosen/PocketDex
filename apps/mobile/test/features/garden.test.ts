import { content } from '@game/content';
import type { Clock, Command, Creature, GameContent, PlayerState, Pot } from '@game/core';
import { BALANCE, execute, FESTIVAL_REALM, newPlayer } from '@game/core';
import { describe, expect, it } from 'vitest';
import { friendOf, inFrontOf, keeps, linesOf, sorted, threadFor } from '../../src/features/garden/friends.ts';
import { CHIP, chipsAt, familyPhoto, sideAt } from '../../src/features/garden/places.ts';
import type { Step } from '../../src/features/garden/pots.ts';
import { keyOf, nextStep, potsOf, seedsOf, sleepersIn } from '../../src/features/garden/pots.ts';
import { potsOnScreen } from '../../src/stage/scenes/garden-view.ts';

const at = (time: string): Clock => ({ now: Date.parse(`${time}Z`), tz: 0 });
const MAY = at('2026-05-25T15:00');

const friend = (uid: string, speciesId: string, patch: Partial<Creature> = {}): Creature => ({
  uid,
  speciesId,
  level: 1,
  love: 0,
  prismatic: false,
  size: 'normal',
  metAt: MAY.now,
  metRealm: 'cozy-hollow',
  origin: 'starter',
  buddyMeters: 0,
  sinceGlowUp: 0,
  ...patch,
});
const player = (friends: Creature[] = [], patch: Partial<PlayerState> = {}): PlayerState => ({
  ...newPlayer(content, { id: 'p1', now: MAY.now, guest: true }),
  creatures: Object.fromEntries(friends.map((one) => [one.uid, one])),
  ...patch,
});
const pot = (id: number, walked?: number): Pot => ({
  id,
  seed:
    walked === undefined
      ? null
      : { speciesId: 'snoozle', pool: ['snoozle', 'soxolo'], meters: 800, walked, plantedAt: MAY.now },
});
const GROWN = { love: BALANCE.creature.hearts.at(-1)! };

describe('dream pots', () => {
  it('are empty, growing or ready', () => {
    expect(potsOf(player())).toEqual([{ id: 1, state: 'empty', left: 0, share: 0 }]);
    expect(potsOf({ pots: [pot(1), pot(2, 200.4), pot(3, 799.9), pot(4, 950)] })).toEqual([
      { id: 1, state: 'empty', left: 0, share: 0 },
      { id: 2, state: 'growing', left: 600, share: 200.4 / 800 },
      { id: 3, state: 'growing', left: 1, share: 799.9 / 800 },
      { id: 4, state: 'ready', left: 0, share: 1 },
    ]);
  });

  it('tell everybody who may be inside, and nobody who it is', () => {
    expect(sleepersIn(pot(1), content)).toEqual([]);
    expect(sleepersIn(pot(1, 0), content).map(({ id }) => id)).toEqual(['snoozle', 'soxolo']);
  });

  it('take seeds with a name first, and leave out seeds in which nobody sleeps', () => {
    const owner = player([], {
      bag: { 'seed-grand': 1, 'seed-small': 2, 'seed-bright': 0, marshmallow: 4 },
      seedBox: [
        { id: 's1', speciesId: 'soxolo', meters: 800 },
        { id: 's2', speciesId: 'nobody-knows', meters: 800 },
      ],
    });
    const seeds = seedsOf(owner, content);
    expect(seeds.map(keyOf)).toEqual(['seed-s1', 'seed-small', 'seed-grand']);
    expect(seeds[1]).toMatchObject({ kind: 'mystery', count: 2, meters: 800 });
    expect(seeds[1]!.kind === 'mystery' && seeds[1]!.species.length).toBeGreaterThan(50);

    const without: GameContent = {
      ...content,
      seedPools: content.seedPools.filter(({ id }) => id !== 'little-dreams'),
    };
    expect(seedsOf(owner, without).map(keyOf)).toEqual(['seed-s1', 'seed-grand']);
  });
});

describe('the next step', () => {
  const soxolo = friend('a', 'soxolo', GROWN);
  const snoozle = friend('b', 'snoozle', { metAt: MAY.now + 5 });
  const rich = { wallet: { ...player().wallet, thread: 5_000 } };
  const everything = player([soxolo, snoozle], {
    ...rich,
    pots: [pot(1), pot(2, 800)],
    bag: { 'seed-small': 1 },
    buddy: 'b',
  });

  it('is to open, to glow, to plant, to care and to walk, in this order', () => {
    expect(nextStep(everything, content, MAY)).toEqual({ do: 'open', pot: 2 });
    const opened = { ...everything, pots: [pot(1), pot(2, 700)] };
    expect(nextStep(opened, content, MAY)).toEqual({ do: 'glowUp', uid: 'a' });
    const poor = { ...opened, wallet: { ...opened.wallet, thread: 0 } };
    expect(nextStep(poor, content, MAY)).toEqual({ do: 'plant', pot: 1 });
    const planted = { ...poor, bag: {} };
    expect(nextStep(planted, content, MAY)).toEqual({ do: 'care', uid: 'b' });
    expect(nextStep({ ...planted, creatures: {}, buddy: null }, content, MAY)).toEqual({ do: 'walk' });
  });

  it('looks after the buddy, else the first of the team, else the newest', () => {
    const three = [soxolo, snoozle, friend('c', 'plumpo', { metAt: MAY.now + 9 })];
    expect(nextStep(player(three, { buddy: 'a', team: ['b'] }), content, MAY)).toEqual({ do: 'care', uid: 'a' });
    expect(nextStep(player(three, { team: ['b', 'a'] }), content, MAY)).toEqual({ do: 'care', uid: 'b' });
    expect(nextStep(player(three), content, MAY)).toEqual({ do: 'care', uid: 'c' });
    // a friend that this version does not know cannot be visited
    expect(nextStep(player([friend('x', 'from-the-future')], { buddy: 'x' }), content, MAY)).toEqual({ do: 'walk' });
  });

  it('is never refused by the rules', () => {
    const evening = at('2026-05-25T21:00');
    const commandOf = (state: PlayerState, step: Step): Command | null => {
      if (step.do === 'open') return { type: 'pot.open', pot: step.pot };
      if (step.do === 'glowUp') return { type: 'creature.glowup', uid: step.uid, together: true };
      if (step.do !== 'plant') return null;
      const [seed] = seedsOf(state, content);
      return {
        type: 'pot.plant',
        pot: step.pot,
        ...(seed!.kind === 'named' ? { seedId: seed!.id } : { item: seed!.item.id }),
      };
    };
    const states = [
      everything,
      { ...everything, pots: [pot(1), pot(2, 799.99)] },
      player([snoozle], { bag: { 'seed-bright': 1 } }),
      player([snoozle], { seedBox: [{ id: 's1', speciesId: 'soxolo', meters: 800 }] }),
      // everybody who can glow, one after the other, with everything that it may need
      ...content.species
        .filter(({ glowUp }) => glowUp)
        .map(({ id, glowUp }) =>
          player([friend('g', id, { ...GROWN, sinceGlowUp: 2_000 })], {
            ...rich,
            bag: glowUp!.item ? { [glowUp!.item]: 1 } : {},
          }),
        ),
    ];
    const tried = new Set<string>();
    for (const state of states)
      for (const clock of [MAY, evening]) {
        const step = nextStep(state, content, clock);
        tried.add(step.do);
        const command = commandOf(state, step);
        if (!command) continue;
        const done = execute(state, command, { ...clock, content });
        expect(done.ok, `${JSON.stringify(step)} ${done.ok ? '' : done.message}`).toBe(true);
      }
    expect([...tried].sort()).toEqual(['care', 'glowUp', 'open', 'plant']);
  });
});

describe('everybody', () => {
  const [lantern] = content.species.filter(({ realm }) => realm === FESTIVAL_REALM);
  const home = player([
    friend('z', 'snoozle', { nickname: 'Ñandú', metAt: 3 }),
    friend('n', 'soxolo', { nickname: 'Nube', metAt: 1 }),
    friend('o', 'plumpo', { nickname: 'ola', metAt: 2 }),
    friend('a', lantern!.id, { nickname: 'Árbol', metAt: 4 }),
    friend('x', 'from-the-future', { metAt: 9 }),
  ]);
  const names = (by: 'newest' | 'name' | 'globe', locale = 'es') =>
    sorted(home, content, by, locale).map(({ name }) => name);

  it('stand in the order that somebody wishes', () => {
    expect(names('newest')).toEqual(['Árbol', 'Ñandú', 'ola', 'Nube']);
    expect(names('name')).toEqual(['Árbol', 'Nube', 'Ñandú', 'ola']);
    expect(names('globe').at(-1)).toBe('Árbol');
    expect(friendOf(home, content, 'x')).toBeNull();
    expect(friendOf(home, content, 'constructor')).toBeNull();
  });

  it('stand in rows, and by globe below its name', () => {
    const sizes = (by: 'newest' | 'globe') =>
      linesOf(sorted(home, content, by, 'es'), 2, by).map((line) =>
        'globe' in line ? line.globe : line.friends.length,
      );
    expect(sizes('newest')).toEqual([2, 2]);
    const globes = sizes('globe');
    expect(globes.slice(-2)).toEqual([FESTIVAL_REALM, 1]);
    expect(globes.filter((one) => typeof one === 'number').reduce((sum, one) => sum + one, 0)).toBe(4);
  });

  it('are on the photo with those first whom the family loves most', () => {
    const many = Array.from({ length: 12 }, (_, i) => friend(`f${i}`, 'snoozle', { metAt: i, favourite: i === 2 }));
    const uids = inFrontOf(player(many, { buddy: 'f0', team: ['f1', 'f0'] }), content).map((one) => one.creature.uid);
    expect(uids).toEqual(['f0', 'f1', 'f11', 'f2', 'f10', 'f9', 'f8']);
  });

  it('stay when they are close to the heart, for the same reasons as in the rules', () => {
    const all = ['a', 'b', 'c', 'd'].map((uid) => friend(uid, 'snoozle', uid === 'c' ? { favourite: true } : {}));
    const state = player(all, { buddy: 'a', team: ['b'] });
    expect(all.map(({ uid }) => keeps(state, uid))).toEqual(['buddy', 'team', 'favourite', null]);
    for (const { uid } of all) {
      const done = execute(state, { type: 'creature.release', uids: [uid] }, { ...MAY, content });
      expect(done.ok, uid).toBe(keeps(state, uid) === null);
    }
  });

  it('leave as much thread as the rules pay', () => {
    const leaving = [
      friend('a', 'snoozle', { level: 7 }),
      friend('b', content.species.find(({ rarity }) => rarity === 'epic')!.id),
      friend('c', 'soxolo'),
    ];
    const state = player([...leaving, friend('d', 'plumpo')]);
    const uids = leaving.map(({ uid }) => uid);
    const done = execute(state, { type: 'creature.release', uids }, { ...MAY, content });
    if (!done.ok) throw new Error(done.message);
    expect(threadFor(state, content, uids)).toBe(done.state.wallet.thread - state.wallet.thread);
  });
});

describe('the places on the screen', () => {
  const PHONES = [
    { width: 320, height: 568, top: 88, foot: 80 },
    { width: 390, height: 844, top: 135, foot: 80 },
    { width: 820, height: 1180, top: 112, foot: 80 },
  ];
  it.each(PHONES)('keep all buttons apart on $width x $height, for both hands', ({ width, height, top, foot }) => {
    const bottom = 78 + 16 + foot;
    const room = { width, height: height - top - bottom };
    for (const leftHanded of [false, true])
      for (const count of [1, 2, 3, 4])
        for (const painted of [false, true]) {
          const covers = { top: Math.ceil(top / 40) * 40, bottom: Math.ceil(bottom / 40) * 40, left: 0, right: 0 };
          const seen = potsOnScreen(count, { width, height }, covers).map(({ x, y }) => ({ x, y: y - top }));
          const chips = chipsAt(count, room, painted ? null : seen);
          const side = sideAt(4, room, chips, leftHanded);
          for (const [i, { x, y }] of chips.entries()) {
            expect(x - CHIP / 2).toBeGreaterThanOrEqual(0);
            expect(x + CHIP / 2).toBeLessThanOrEqual(width);
            expect(y + CHIP).toBeLessThanOrEqual(room.height);
            if (i) expect(x - chips[i - 1]!.x).toBeGreaterThanOrEqual(CHIP);
            const beside = leftHanded ? x - CHIP / 2 >= 72 : x + CHIP / 2 <= width - 72;
            expect(beside || room.height - side.bottom <= y, `pot ${i + 1} of ${count}`).toBe(true);
          }
          expect(side.columns).toBe(1);
          expect(side.bottom + 4 * 61 + 3 * side.gap).toBeLessThanOrEqual(room.height);
        }
  });

  it('put the round buttons into two columns when a phone is too low for one', () => {
    const room = { width: 320, height: 262 };
    const chips = chipsAt(4, room, null);
    expect(sideAt(4, room, chips, false)).toEqual({ bottom: CHIP + 4, columns: 2, gap: 0 });
    expect(sideAt(4, room, chipsAt(1, room, null), false).columns).toBe(1);
  });

  it('let nobody on the photo stand outside of it or in front of a face', () => {
    for (const room of [
      { width: 224, height: 170 },
      { width: 294, height: 420 },
      { width: 700, height: 700 },
    ])
      for (let count = 1; count <= 7; count++) {
        const seats = familyPhoto(count, room);
        expect(seats).toHaveLength(count);
        for (const { x, y, size } of seats) {
          expect(size).toBeGreaterThan(44);
          expect(x - size / 2).toBeGreaterThanOrEqual(-1);
          expect(x + size / 2).toBeLessThanOrEqual(room.width + 1);
          expect(y - size / 2).toBeGreaterThanOrEqual(-1);
          expect(y + size / 2).toBeLessThanOrEqual(room.height + 1);
        }
        for (const a of seats)
          for (const b of seats) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.size * 0.8);
      }
    expect(familyPhoto(0, { width: 200, height: 200 })).toEqual([]);
  });
});
