import type { Outing, PersonalSpawn, QuestState, Vec2 } from '@game/core';
import { MINUTE } from '@game/core';
import type { Neighbour, WellPlace } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { aroundOf, focusOf, roughly, waitingAround, wander } from '../../src/features/globe/around.ts';
import type { DuskWatch } from '../../src/features/globe/now.ts';
import {
  daylightOf,
  duskOf,
  isCutOff,
  momentOf,
  presentsIn,
  sunOf,
  troubleOf,
  watchDusk,
} from '../../src/features/globe/now.ts';
import { isBatterySleepy } from '../../src/services/shared/battery.ts';
import type { Dusk } from '../../src/state/dusk.ts';

const HERE: Vec2 = { x: 0, y: 0 };
const wild = (key: string, x: number, more: Partial<Neighbour> = {}): Neighbour =>
  ({ key, pos: { x, y: 0 }, from: { kind: 'wild' }, spawn: {}, hidden: false, ...more }) as Neighbour;
const own = (key: string, x: number, more: Partial<PersonalSpawn> = {}): Neighbour =>
  wild(key, x, { from: { kind: 'personal', id: key }, spawn: more as PersonalSpawn });
/** Came by Cloud Ride or Memory Lantern. */
const visitor = (key: string, x: number, bornAt = 1): Neighbour =>
  own(key, x, { kind: 'called', atHome: true, bornAt });
const well = (key: string, x: number, more: Partial<WellPlace> = {}): WellPlace =>
  ({ key, pos: { x, y: 0 }, at: { kind: 'map', slot: 1 }, ...more }) as WellPlace;
const around = (near: Neighbour[], wells: WellPlace[] = [], chosen: string | null = null) =>
  aroundOf({ near, wells, pos: HERE }, chosen);

describe('who is close', () => {
  it('takes the closest one, and says whether it is close enough', () => {
    expect(around([wild('far', 90), wild('near', 50)]).creature).toMatchObject({ item: { key: 'near' }, reach: false });
    expect(around([wild('far', 90), wild('near', 45)]).creature).toMatchObject({ metres: 45, reach: true });
    expect(around([]).creature).toBeNull();
  });

  it('knows that somebody who came for this player waits everywhere', () => {
    expect(around([wild('a', 60), own('mine', 150)]).creature).toMatchObject({ item: { key: 'mine' }, reach: true });
  });

  it('never tells what is under a heap of snow', () => {
    expect(around([wild('snow', 5, { hidden: true }), wild('b', 80)]).creature?.item.key).toBe('b');
  });

  it('keeps the one that was touched on the map, as long as it is there', () => {
    const near = [wild('a', 10), wild('b', 100)];
    expect(around(near, [], 'b').creature).toMatchObject({ item: { key: 'b' }, reach: false });
    expect(around([near[0]!], [], 'b').creature?.item.key).toBe('a');
  });

  it('talks first about the visitor whom the family has called, also when somebody else stands closer', () => {
    const near = [wild('a', 5), own('from the trail', 8), visitor('mine', 28)];
    expect(around(near).creature).toMatchObject({ item: { key: 'mine' }, metres: 28, reach: true });
    expect(focusOf(around(near, [well('w', 5)]), null)).toBe('creature');
    // the finger decides, and what was touched long ago is gone
    expect(around(near, [], 'a').creature?.item.key).toBe('a');
    expect(around(near, [well('w', 5)], 'w').creature?.item.key).toBe('mine');
    expect(around(near, [], 'greeted before').creature?.item.key).toBe('mine');
    // nobody has to say hello: a few steps further on the others have their turn
    expect(around([wild('a', 5), visitor('mine', 46)]).creature?.item.key).toBe('a');
    expect(around([visitor('mine', 46)]).creature).toMatchObject({ item: { key: 'mine' }, reach: true });
  });

  it('talks first about somebody whom the family has walked for, and not about a stranger who costs Light', () => {
    const back = own('from the trail', 28, { kind: 'trail', bornAt: 5 });
    const near = [wild('a', 5), own('b', 12, { kind: 'walkby', bornAt: 9 }), back];
    expect(around(near).creature).toMatchObject({ item: { key: 'from the trail' }, reach: true });
    expect(around([wild('a', 5), own('won', 28, { kind: 'stage', bornAt: 1 })]).creature?.item.key).toBe('won');
    // the finger decides, and whoever walks on without a hello meets the others
    expect(around(near, [], 'a').creature?.item.key).toBe('a');
    expect(around([wild('a', 5), { ...back, pos: { x: 46, y: 0 } }]).creature?.item.key).toBe('a');
    // called a moment ago: that is the newest wish
    expect(around([back, visitor('mine', 20, 6)]).creature?.item.key).toBe('mine');
    expect(around([back, visitor('mine', 20, 4)]).creature?.item.key).toBe('from the trail');
  });

  it('of two visitors the one who came last is the one whom a child has just chosen', () => {
    const [brothers, mine] = [visitor('of my brother', 12, 1), visitor('mine', 28, 2)];
    expect(around([brothers, mine]).creature?.item.key).toBe('mine');
    expect(around([visitor('mine', 12, 2), visitor('of my brother', 28, 1)]).creature?.item.key).toBe('mine');
    // greeted, or left behind: then it is the turn of the other one
    expect(around([brothers]).creature?.item.key).toBe('of my brother');
    expect(around([brothers, visitor('mine', 46, 2)]).creature?.item.key).toBe('of my brother');
    expect(around([brothers, mine], [], 'of my brother').creature?.item.key).toBe('of my brother');
  });

  it('leaves a visitor alone who has to wait until tomorrow, and talks about whoever is outside', () => {
    const near = [visitor('mine', 12), own('from the trail', 30, { kind: 'trail', bornAt: 1 }), wild('a', 60)];
    const later = (some: Neighbour[], chosen: string | null = null, wells: WellPlace[] = []) =>
      aroundOf({ near: some, wells, pos: HERE }, chosen, true);
    expect(later(near).creature?.item.key).toBe('from the trail');
    expect(later([visitor('mine', 12), wild('a', 60)]).creature).toMatchObject({ item: { key: 'a' }, reach: false });
    const water = later([visitor('mine', 12)], null, [well('w', 20)]);
    expect([water.creature, focusOf(water, null)]).toEqual([null, 'well']);
    // the finger that touches it hears why
    expect(later(near, 'mine').creature?.item.key).toBe('mine');
  });

  it('talks about what can be done now, then about friends, then about water', () => {
    const [a, w] = [wild('a', 100), well('w', 20)];
    expect(focusOf(around([a], [w]), null)).toBe('well');
    expect(focusOf(around([wild('a', 20)], [w]), null)).toBe('creature');
    expect(focusOf(around([a], [well('w', 20, { restsUntil: 1 })]), null)).toBe('creature');
    expect(focusOf(around([], [well('w', 20, { restsUntil: 1 })]), null)).toBe('well');
    expect(focusOf(around([wild('a', 20)], [well('w', 300)], 'w'), 'w')).toBe('well');
    expect(focusOf(around([]), null)).toBeNull();
  });

  it('says distances in tens', () => {
    expect([3, 14, 36, 128].map(roughly)).toEqual([10, 10, 40, 130]);
  });
});

describe('a grown-up points at a place that is not safe', () => {
  const at = (key: string, x: number, y: number): Neighbour => wild(key, 0, { pos: { x, y } });

  it('by whoever waits there: creatures and wells up to 150 m away, the nearest first', () => {
    const near = [at('north', 0, 150), at('too far', 0, 151), at('snow', 30, 0), own('mine', 12)];
    const found = waitingAround({ near, wells: [well('well', -60)], pos: HERE, headingDeg: 0 });
    expect(found.map(({ key, metres, side }) => [key, metres, side])).toEqual([
      ['mine', 12, 'right'],
      ['snow', 30, 'right'],
      ['well', 60, 'left'],
      ['north', 150, 'ahead'],
    ]);
    expect(found.map(({ creature }) => creature?.key ?? null)).toEqual(['mine', 'snow', null, 'north']);
  });

  it('and hears on which side of the map it is, wherever they look', () => {
    const side = (headingDeg: number): string =>
      waitingAround({ near: [at('one', 0, 50)], wells: [], pos: HERE, headingDeg })[0]!.side;
    expect([0, 40, 90, 180, 270, 320, 360].map(side)).toEqual([
      'ahead',
      'ahead',
      'left',
      'behind',
      'right',
      'ahead',
      'ahead',
    ]);
  });
});

describe('wandering on the sofa', () => {
  it('goes straight on, and turns back before the globe ends', () => {
    expect(wander(HERE, 90, 400)).toMatchObject({ x: 100 });
    const back = wander({ x: 350, y: 0 }, 90, 400);
    expect(back.x).toBeCloseTo(250);
    for (let heading = 0; heading < 360; heading += 15) {
      const next = wander({ x: 200, y: -300 }, heading, 400);
      expect(Math.hypot(next.x, next.y)).toBeLessThan(400);
    }
  });
});

describe('the light of a walk', () => {
  const light = (minutes: number, more: Partial<Outing> = {}): Outing =>
    ({ activeMs: minutes * MINUTE, daylightMs: 25 * MINUTE, sunset: false, ...more }) as Outing;

  it('knows the three moments', () => {
    expect(momentOf(null)).toBe('asleep');
    expect(momentOf(light(3))).toBe('walking');
    expect(momentOf(light(25, { sunset: true }))).toBe('sunset');
  });

  it('lets the sun go its way and the evening come at the end', () => {
    expect(sunOf(light(0))).toBe(0);
    expect(sunOf(light(12.5))).toBeCloseTo(0.5);
    expect(sunOf(light(4, { sunset: true }))).toBe(1);
    expect(duskOf(light(19))).toBe(0);
    expect(duskOf(light(22.5))).toBeGreaterThan(0.2);
    expect(duskOf(light(25, { sunset: true }))).toBeGreaterThan(duskOf(light(24.9)));
    expect([light(2), light(14), light(22)].map(daylightOf)).toEqual(['much', 'half', 'little']);
  });

  it('says only the most important trouble', () => {
    expect(troubleOf({ tooFast: true, sensors: 'denied', outside: true, dusk: true })).toBe('tooFast');
    expect(troubleOf({ tooFast: false, sensors: 'weak', outside: true, dusk: true })).toBe('weak');
    expect(troubleOf({ tooFast: false, sensors: 'ok', outside: true, dusk: true })).toBe('outside');
    expect(troubleOf({ tooFast: false, sensors: 'ok', outside: false, dusk: true })).toBe('dusk');
    expect(troubleOf({ tooFast: false, sensors: 'idle', outside: false, dusk: false })).toBeNull();
    // it can wait until they are home
    expect(troubleOf({ tooFast: false, sensors: 'ok', outside: false, dusk: true, cutOff: true })).toBe('dusk');
    expect(troubleOf({ tooFast: false, sensors: 'ok', outside: false, dusk: false, cutOff: true })).toBe('thread');
  });

  it('speaks about the battery before everything but a ride', () => {
    const all = { sensors: 'denied', outside: true, dusk: true, battery: true, cutOff: true } as const;
    expect(troubleOf({ ...all, tooFast: true })).toBe('tooFast');
    expect(troubleOf({ ...all, tooFast: false })).toBe('battery');
    expect(troubleOf({ ...all, tooFast: false, battery: false })).toBe('denied');
  });

  it('knows a sleepy battery, and does not change its mind with every percent', () => {
    const at = (level: number, charging = false) => ({ level, charging });
    expect(isBatterySleepy(false, at(0.15))).toBe(false);
    expect(isBatterySleepy(false, at(0.14))).toBe(true);
    expect(isBatterySleepy(false, at(0.14, true))).toBe(false);
    expect(isBatterySleepy(true, at(0.15))).toBe(true);
    expect(isBatterySleepy(true, at(0.19))).toBe(true);
    expect(isBatterySleepy(true, at(0.2))).toBe(false);
    expect(isBatterySleepy(true, at(0.05, true))).toBe(false);
    // a phone that does not say it is not empty, and one that stops saying it has not been charged
    expect(isBatterySleepy(false, null)).toBe(false);
    expect(isBatterySleepy(true, null)).toBe(true);
  });

  it('speaks about the thread to the family only on the first day without anybody', () => {
    const seeds = { '2026-12-30': 1, '2027-01-01': 2 };
    expect(isCutOff(true, seeds, '2026-12-30')).toBe(false);
    expect(isCutOff(true, seeds, '2027-01-01')).toBe(false);
    expect(isCutOff(true, seeds, '2027-01-02')).toBe(true);
    // only without a connection: the days come with the next answer
    expect(isCutOff(false, seeds, '2027-01-02')).toBe(false);
  });
});

describe('a word before it gets dark', () => {
  type Look = { walk?: number | null; dusk: Dusk; onTheSofa?: boolean };
  const follow = (looks: Look[], from: DuskWatch | null = null): DuskWatch | null =>
    looks.reduce((watch, { walk = 1, dusk, onTheSofa = false }) => watchDusk(watch, { walk, dusk, onTheSofa }), from);

  it('is said when the light changes during the walk', () => {
    expect(follow([{ walk: null, dusk: 'soon' }])).toBeNull();
    expect(follow([{ dusk: 'light' }])?.note).toBe('none');
    expect(follow([{ dusk: 'light' }, { dusk: 'soon' }])?.note).toBe('waits');
  });

  it('is said once, and again on the next walk', () => {
    const over: DuskWatch = { walk: 1, last: 'soon', note: 'over' };
    expect(follow([{ dusk: 'light' }, { dusk: 'soon' }], over)?.note).toBe('over');
    expect(
      follow(
        [
          { walk: 2, dusk: 'light' },
          { walk: 2, dusk: 'soon' },
        ],
        over,
      )?.note,
    ).toBe('waits');
  });

  it('was said at the door when the walk begins late, or when the app was closed in between', () => {
    expect(follow([{ dusk: 'soon' }, { dusk: 'soon' }])?.note).toBe('none');
    expect(follow([{ dusk: 'dark' }])?.note).toBe('none');
  });

  it('is never true too late', () => {
    expect(follow([{ dusk: 'light' }, { dusk: 'soon' }, { dusk: 'dark' }])?.note).toBe('over');
    expect(follow([{ dusk: 'light' }, { dusk: 'dark' }])?.note).toBe('none');
  });

  it('is not for the sofa, but for whoever leaves it', () => {
    const sofa = follow([
      { dusk: 'light', onTheSofa: true },
      { dusk: 'soon', onTheSofa: true },
    ]);
    expect(sofa?.note).toBe('none');
    expect(follow([{ dusk: 'soon' }], sofa)?.note).toBe('waits');
    expect(follow([{ dusk: 'light' }, { dusk: 'soon' }, { dusk: 'soon', onTheSofa: true }])?.note).toBe('none');
  });

  it('does not wake the screen up when nothing has changed', () => {
    const watch = follow([{ dusk: 'light' }]);
    expect(watchDusk(watch, { walk: 1, dusk: 'light', onTheSofa: false })).toBe(watch);
  });
});

describe('the mark on a round button', () => {
  it('counts the presents that wait, not what was collected already', () => {
    const quest = (progress: number, more: Partial<QuestState> = {}): QuestState => ({
      id: 'q',
      objective: { kind: 'well', count: 2 },
      progress,
      claimed: false,
      ...more,
    });
    expect(presentsIn([])).toBe(0);
    expect(presentsIn([quest(1), quest(2, { claimed: true })])).toBe(0);
    expect(presentsIn([quest(2), quest(1, { others: 5 }), quest(1)])).toBe(2);
  });
});
