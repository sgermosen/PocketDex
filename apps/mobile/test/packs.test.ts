import { content } from '@game/content';
import type { PlayerState, RealmId, RealmProgress } from '@game/core';
import { DAY, HOUR, MINUTE, newPlayer } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import { AssetError } from '../src/services/assets/manifest.ts';
import type { PackKeeper } from '../src/state/packs.ts';
import { createPackKeeper, packsFor } from '../src/state/packs.ts';
import { ManualTime, settled, WEDNESDAY } from './support/time.ts';

const NEW = newPlayer(content, { id: 'p1', now: WEDNESDAY, guest: true });
const LAST = content.realmById.get('cozy-hollow')!.stages.length - 1;
const clock = { now: WEDNESDAY, tz: 0 };

const from = (home: string): string => content.species.find((one) => (one.eventId ?? one.realm) === home)!.id;
const friends = (...homes: string[]): PlayerState['creatures'] =>
  Object.fromEntries(
    homes.map((home, i) => [`c${i}`, { ...Object.values(NEW.creatures)[0]!, uid: `c${i}`, speciesId: from(home) }]),
  );
const awake = (stage = 0, more: Partial<RealmProgress> = {}): RealmProgress => ({
  unlocked: true,
  stage,
  stages: {},
  cleared: false,
  introSeen: true,
  ...more,
});
const globes = (realms: Record<RealmId, RealmProgress>): PlayerState['realms'] => ({ ...NEW.realms, ...realms });

describe('the packs that a family needs', () => {
  it('are none but the first globe at the beginning', () => {
    expect(packsFor(NEW, content, clock)).toEqual(['cozy-hollow']);
  });

  it('come in the order in which somebody looks for them, each of them once', () => {
    const player: PlayerState = {
      ...NEW,
      realm: 'backyard-wilds',
      realms: globes({ 'cozy-hollow': awake(12, { cleared: true }), 'backyard-wilds': awake(LAST) }),
      // two of them were traded, one of these belongs to a festival
      creatures: friends('backyard-wilds', 'crumb-kingdom', 'moon-journey', 'crumb-kingdom'),
      pots: [
        { id: 0, seed: null },
        { id: 1, seed: seedOf('echo-attic') },
      ],
    };
    expect(packsFor(player, content, { now: Date.parse('2026-10-18T09:00:00Z'), tz: 0 })).toEqual([
      'backyard-wilds',
      'crumb-kingdom',
      'moon-journey',
      'echo-attic',
      'kind-masks',
      'cozy-hollow',
      'puddle-harbor',
    ]);
  });

  it('bring the next globe while the last stage is open, so that it is there when it wakes up', () => {
    const at = (stage: number) => packsFor({ ...NEW, realms: globes({ 'cozy-hollow': awake(stage) }) }, content, clock);
    expect(at(LAST - 1)).toEqual(['cozy-hollow']);
    expect(at(LAST)).toEqual(['cozy-hollow', 'backyard-wilds']);
    const cleared = globes({ 'cozy-hollow': awake(LAST + 1, { cleared: true }), 'backyard-wilds': awake() });
    expect(packsFor({ ...NEW, realms: cleared }, content, clock)).toEqual(['cozy-hollow', 'backyard-wilds']);
  });

  it('bring a festival three days before it begins, by the calendar of the family', () => {
    const on = (day: string, tz = 0) => packsFor(NEW, content, { now: Date.parse(day), tz }).slice(1);
    expect(on('2026-10-16T12:00:00Z')).toEqual([]);
    expect(on('2026-10-17T12:00:00Z')).toEqual(['kind-masks']);
    expect(on('2026-10-16T23:00:00Z', 120)).toEqual(['kind-masks']);
    expect(on('2026-11-03T12:00:00Z')).toEqual(['kind-masks']);
    expect(on('2026-11-04T12:00:00Z')).toEqual([]);
  });

  it('do not fail over a creature that an older app does not know', () => {
    const creatures = friends('puddle-harbor');
    creatures.c1 = { ...creatures.c0!, uid: 'c1', speciesId: 'somebody-new' };
    expect(packsFor({ ...NEW, creatures }, content, clock)).toEqual(['cozy-hollow', 'puddle-harbor']);
  });
});

const seedOf = (home: string) => ({
  speciesId: from(home),
  pool: [from(home)],
  meters: 2_000,
  walked: 0,
  plantedAt: WEDNESDAY,
});

describe('loading them', () => {
  let time: ManualTime;
  let wanted: string[];
  let asked: string[];
  /** How the next requests end. Whoever is not listed gets the pack at once. */
  let answers: Record<string, Error | Promise<void>>;
  let keeper: PackKeeper;

  beforeEach(() => {
    time = new ManualTime();
    wanted = ['one', 'two', 'three'];
    asked = [];
    answers = {};
    keeper = createPackKeeper({
      wanted: () => wanted,
      now: () => time.now,
      async ensure(id) {
        asked.push(id);
        const answer = answers[id];
        if (answer instanceof Error) throw answer;
        await answer;
      },
    });
  });

  it('goes one after the other', async () => {
    let arrives = (): void => undefined;
    answers.one = new Promise((done) => {
      arrives = done;
    });
    const round = keeper.look();
    await settled();
    expect(asked).toEqual(['one']);
    arrives();
    await round;
    expect(asked).toEqual(['one', 'two', 'three']);
  });

  it('is never done twice at the same time, and a new friend during a round is not forgotten', async () => {
    let arrives = (): void => undefined;
    answers.one = new Promise((done) => {
      arrives = done;
    });
    const first = keeper.look();
    wanted = ['one', 'four', 'two', 'three'];
    const second = keeper.look();
    await settled();
    expect(asked).toEqual(['one']);
    arrives();
    await Promise.all([first, second]);
    expect(asked).toEqual(['one', 'four', 'two', 'three']);
  });

  it.each([
    ['a phone in a tunnel', new NetError('offline', 'No network')],
    ['a download that breaks off', new AssetError('network', 'models/x.glb could not be loaded')],
    ['a full phone', new AssetError('space', 'There is not enough room on this phone')],
  ])('%s goes on with the same pack, but not before a minute is over', async (_, problem) => {
    answers.two = problem;
    await expect(keeper.look()).rejects.toBe(problem);
    expect(asked, 'the third one would throw away what is there of the second').toEqual(['one', 'two']);
    delete answers.two;
    time.now += MINUTE - 1;
    await keeper.look();
    expect(asked).toHaveLength(2);
    time.now += 1;
    await keeper.look();
    expect(asked).toEqual(['one', 'two', 'two', 'three']);
  });

  it.each(['unknownPack', 'hash', 'signature', 'manifest'] as const)(
    'does not ask again and again for something that we have not published well: %s',
    async (code) => {
      answers.one = new AssetError(code, 'The same answer for everybody');
      await keeper.look();
      expect(asked).toEqual(['one', 'two', 'three']);
      time.now += HOUR;
      await keeper.look();
      expect(asked).toHaveLength(3);
      time.now += 5 * HOUR;
      await keeper.look();
      expect(asked).toHaveLength(6);
    },
  );

  it('looks again after six hours, because a pack may have been repaired', async () => {
    await keeper.look();
    time.now += 6 * HOUR - 1;
    wanted.push('four');
    await keeper.look();
    expect(asked).toEqual(['one', 'two', 'three', 'four']);
    time.now += 1;
    await keeper.look();
    expect(asked.slice(4)).toEqual(['one', 'two', 'three']);
  });

  it('does not wait for a day when the clock of the phone was a day fast', async () => {
    answers.one = new NetError('offline', 'No network');
    await expect(keeper.look()).rejects.toThrow();
    delete answers.one;
    time.now -= DAY;
    await keeper.look();
    expect(asked).toEqual(['one', 'one', 'two', 'three']);
  });
});
