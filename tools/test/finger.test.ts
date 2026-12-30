import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SealId } from '@game/core';
import { BALANCE, miniGameFor, Rng, SEAL_PATHS } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { lullaby } from '../../apps/mobile/src/games/models/lullaby.ts';
import { AccelerationSteps } from '../../apps/mobile/src/services/shared/step-meter.ts';
import type { Phone } from '../finger/body.ts';
import { toyOn } from '../finger/games.ts';
import { order } from '../finger/hand.ts';
import { STEP_MS, swing } from '../finger/legs.ts';
import { comfort, onGlass, sealIn } from '../finger/meeting.ts';
import { busiest, pushes, wakingPlace } from '../finger/phone.ts';
import { metres } from '../finger/play.ts';
import { Player } from '../finger/player.ts';
import type { Thing } from '../finger/reading.ts';
import { canBeMet, find, listed, middle, nameless, spoken, whereabouts } from '../finger/reading.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** Does something in the app have this testID? Some are put together: `tab-${tab}`. */
function names(folder: string): (id: string) => boolean {
  const code = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => readFileSync(join(folder, name), 'utf8'))
    .join('\n');
  const whole = new Set([...code.matchAll(/["']([a-z][a-z-]+)["']/g)].map(([, id]) => id));
  const begun = [...code.matchAll(/`([a-z][a-z-]*-)\$\{/g)].map(([, start]) => start!);
  return (id) => whole.has(id) || begun.some((start) => id.startsWith(start));
}
const thing = (one: Partial<Thing>): Thing => ({ in: -1, at: [0, 0, 100, 50], read: true, ...one });

describe('what a screen reader finds', () => {
  const things = [
    thing({ id: 'screen', at: [0, 0, 540, 1200] }),
    thing({ in: 0, id: 'say-hello', press: true, at: [40, 900, 500, 1000] }),
    thing({ in: 1, text: 'Say hello' }),
    thing({ in: 1, text: '3' }),
    thing({ in: 0, id: 'bag', press: true, label: 'Bag' }),
    thing({ in: 0, id: 'round', press: true }),
    thing({ in: 5, press: true, label: 'Inside' }),
    thing({ in: 0, id: 'hidden', press: true, read: false }),
  ];

  it('is the label, the text, or the words inside that nobody can touch by themselves', () => {
    expect(spoken(things, 1)).toBe('Say hello, 3');
    expect(spoken(things, 4)).toBe('Bag');
    expect(spoken(things, 5)).toBe('');
  });

  it('is nothing for a button without words, and that is a fault', () => {
    expect(nameless(things).map(({ id }) => id)).toEqual(['round']);
  });

  it('is found in the code by its own name, or by the closest one around it', () => {
    expect(whereabouts(things, things[5]!)).toBe('round');
    expect(whereabouts(things, things[2]!)).toBe('something of 100 × 50 at 0,0 in say-hello');
    expect(whereabouts([thing({ press: true })], thing({ press: true }))).toContain('in the window');
  });

  it('is the last one with a name, because it lies above the others, and never a sliver at the edge', () => {
    const two = [thing({ id: 'next', at: [0, 0, 80, 80] }), thing({ id: 'next', at: [100, 0, 180, 80] })];
    expect(middle(find(two, 'next')!)).toEqual({ x: 140, y: 40 });
    expect(find([...two, thing({ id: 'next', at: [0, 1196, 80, 1200] })], 'next')).toBe(two[1]);
    expect(canBeMet(thing({ at: [0, 0, 4, 90] }))).toBe(false);
  });

  it('can be read by whoever wants to know where a play got stuck', () => {
    expect(listed(things)).toContain('say-hello (press): Say hello, 3');
  });
});

describe('the fingers', () => {
  it('get one line each, and a tap is a line with one point', () => {
    expect(order(70, [[{ x: 12, y: 30.25 }]])).toBe('draw 70 12.0,30.3');
    const thumbs = [[{ x: 100, y: 900 }], [{ x: 300, y: 900 }]];
    expect(order(9_000, thumbs)).toBe('draw 9000 100.0,900.0 / 300.0,900.0');
  });

  it('follow the light of every ribbon, whatever language the pane speaks', () => {
    for (const locale of ['en', 'es'] as const) {
      const t = createTranslator(locale);
      for (const seal of Object.keys(SEAL_PATHS) as SealId[])
        expect(sealIn(t('encounter.ribbon.glass', { shape: t(`common.ribbon.${seal}`) }))).toBe(seal);
    }
    expect(sealIn('A picture')).toBeUndefined();
    const pane: [number, number, number, number] = [40, 300, 500, 760];
    for (const { x, y } of onGlass('heart', { at: pane }, 1.3125)) {
      expect(x).toBeGreaterThan(40 + 26);
      expect(x).toBeLessThan(500 - 26);
      expect(y).toBeGreaterThan(300 + 26);
      expect(y).toBeLessThan(760 - 26);
    }
  });

  it('know a toy by its words', () => {
    for (const locale of ['en', 'es'] as const) {
      const cradle = thing({ press: true, label: createTranslator(locale)('games.lullaby.cradle') });
      expect(toyOn([thing({ id: 'game-glass' }), cradle])?.thing).toBe(cradle);
    }
    expect(toyOn([thing({ id: 'game-glass' }), thing({ press: true, label: 'Bag' })])).toBeUndefined();
  });

  it('pop the bubble that is far from every edge, never the one with a cold', () => {
    const glass = thing({ id: 'game-glass', at: [0, 100, 400, 900] });
    // what a screen reader finds in the place of all bubbles
    const handle = thing({
      press: true,
      label: createTranslator('en')('games.tickle-bubbles.laughs'),
      at: [160, 460, 240, 540],
    });
    const leaving = thing({ id: 'bubble', at: [90, 100, 170, 160] });
    const gone = thing({ id: 'bubble', at: [180, 498, 230, 500] });
    const near = thing({ id: 'bubble', at: [230, 560, 310, 640] });
    const cold = thing({ id: 'bubble-with-a-cold', at: [160, 460, 240, 540] });
    expect(toyOn([glass, handle, cold, leaving, near, gone])?.thing).toBe(near);
    expect(toyOn([glass, handle, cold])?.thing).toBe(handle);
  });

  it.each([16, 100, 500, 1_000])('rock the moon until it sleeps, on a phone with a picture every %i ms', (picture) => {
    const label = createTranslator('en')('games.lullaby.cradle');
    const toy = toyOn([thing({ press: true, label, at: [100, 500, 260, 640] })])!;
    const density = 0.875;
    const asleep = [1, 2, 4, 8].some((patience) => {
      const { ms, line } = toy.hand(toy.thing, density, patience);
      let moon = lullaby.begin(miniGameFor('sleepy', 'classic', 'common'), new Rng(0), false);
      let before = line[0]!.x;
      for (let now = picture; now <= ms && moon.swings < moon.steps; now += picture) {
        const [corner, part] = [Math.floor((now / ms) * (line.length - 1)), ((now / ms) * (line.length - 1)) % 1];
        const from = line[corner]!.x;
        const x = from + ((line[corner + 1]?.x ?? from) - from) * part;
        // the app counts at most a tenth of a second for each picture
        moon = lullaby.advance(lullaby.touch(moon, { move: (x - before) / density }), Math.min(100, picture));
        before = x;
      }
      return moon.swings === moon.steps;
    });
    expect(asleep).toBe(true);
  });

  it('find on the way only what the app really has', () => {
    const wanted = readFileSync(join(root, 'tools/finger/play.ts'), 'utf8').matchAll(
      /\.(?:tap|see|there|within|hold)\(([^\n]*)/g,
    );
    const ids = new Set(
      [...wanted].flatMap(([, all = '']) => [...all.matchAll(/'([a-z][a-z-]+)'/g)].map(([, id]) => id!)),
    );
    expect(ids.size).toBeGreaterThan(20);
    const app = names(join(root, 'apps/mobile/src'));
    expect([...ids].filter((id) => !app(id))).toEqual([]);
  });
});

it('goes on when the ribbon is finished and a slow phone still shows its pane', async () => {
  const t = createTranslator('en');
  const pane = thing({
    id: 'ribbon-glass',
    label: t('encounter.ribbon.glass', { shape: t('common.ribbon.wave') }),
    at: [0, 0, 300, 300],
  });
  const end = thing({ id: 'first-page' });
  // it is there, it holds still, and after the line it is there once more in an old picture. Then come the true colours, and the page
  const looks = [[pane], [pane], [pane], [pane], [], [end]];
  let [look, lines] = [0, 0];
  const phone = { app: 'the game', density: 1, patience: 3_000 } as Phone;
  const player = new Player(
    phone,
    mkdtempSync(join(tmpdir(), 'finger-')),
    {
      looks: { count: 0, ms: 0 },
      look: async () => [{ app: phone.app, system: false, things: looks[Math.min(look++, looks.length - 1)]! }],
      draw: async () => void lines++,
      end: () => {},
    },
    { steps: () => 0, walk: () => {}, stand: async () => {}, end: () => {} },
  );
  await comfort(player, 'first-page', false);
  expect(lines).toBe(1);
  // whatever has to come is still missed
  await expect(player.still('meeting-go-on')).rejects.toThrow('there is no meeting-go-on');
}, 15_000);

it('goes on after a chapter that got stuck, but nobody can go on without a phone', async () => {
  let gone = false;
  const phone = { app: 'the game', density: 1, photo: () => Buffer.from(''), busy: () => '', gone: () => gone };
  const player = new Player(
    phone as Phone,
    mkdtempSync(join(tmpdir(), 'finger-')),
    { looks: { count: 0, ms: 0 }, look: async () => [], draw: async () => {}, end: () => {} },
    { steps: () => 0, walk: () => {}, stand: async () => {}, end: () => {} },
  );
  const walk = (): Promise<boolean> => player.chapter('a walk', async () => player.stuck('there is no path'));
  expect(await walk()).toBe(false);
  gone = true;
  await expect(walk()).rejects.toThrow('there is no path');
});

describe('the legs', () => {
  it('are counted by the app as they are walked', () => {
    const counter = new AccelerationSteps();
    let counted = 0;
    for (let ms = 0; ms < 100 * STEP_MS; ms += 40) counted += counter.push(0, swing(ms) / 9.81, 0, 1_000 + ms);
    expect(counted).toBeGreaterThanOrEqual(98);
    expect(counted).toBeLessThanOrEqual(100);
  });

  it('know how far they went', () => {
    expect(metres('310 m')).toBe(310);
    expect(metres('1.2 km')).toBe(1_200);
    expect(metres('1,2 km')).toBe(1_200);
    expect(createTranslator('en').distance(100 * BALANCE.movement.strideM.kid)).toMatch(/^55\sm$/);
  });
});

it('knows who keeps the phone busy, now and not since it was switched on', () => {
  const now = [
    '98.3 mqt_v_js        com.example.mirabrilla',
    ' 187 GLThread 211',
    '  35 surfaceflinger  surfaceflinger',
    ' 4.0 logcat',
  ];
  const top = ['12.0 main            com.example.mirabrilla', ' 3.1 logcat', '', ...now, ''].join('\n');
  expect(busiest(top)).toBe(
    '98.3 % mqt_v_js com.example.mirabrilla, 187 % GLThread 211, 35 % surfaceflinger surfaceflinger, 4.0 % logcat',
  );
  expect(busiest('')).toBe('');
});

it('writes down what the phone felt when steps are missing, and nothing about other sensors and apps', () => {
  const sensors = [
    'Recent Sensor events:',
    'Goldfish 3-axis Gyroscope: last 2 events',
    '\t 1 (ts=100.0, wall=11:20:14.123) 0.00, 0.00, 0.00, ',
    'Goldfish 3-axis Accelerometer: last 2 events',
    '\t 1 (ts=100.1, wall=11:20:14.223) 0.00, 9.81, 0.00, ',
    '\t 2 (ts=100.3, wall=11:20:14.423) 0.00, 13.10, 0.00, ',
    'Active sensors:',
    'Previous Registrations:',
    '11:20:10 + 0x00000001 pid= 6356 uid=10190 package=com.example.game samplingPeriod=200000us batchingPeriod=0us',
    '11:20:10 + 0x00000001 pid= 6356 uid=10190 package=game.motion.MotionModule samplingPeriod=40000us batchingPeriod=500000us',
    '11:20:09 + 0x00000001 pid=  900 uid= 1000 package=android samplingPeriod=66667us batchingPeriod=0us',
  ];
  expect(pushes(sensors.join('\n'), 'com.example.game')).toEqual([
    '11:20:10 + 0x00000001 pid= 6356 uid=10190 package=com.example.game samplingPeriod=200000us batchingPeriod=0us',
    '11:20:10 + 0x00000001 pid= 6356 uid=10190 package=game.motion.MotionModule samplingPeriod=40000us batchingPeriod=500000us',
    '1 (ts=100.1, wall=11:20:14.223) 0.00, 9.81, 0.00,',
    '2 (ts=100.3, wall=11:20:14.423) 0.00, 13.10, 0.00,',
  ]);
  expect(pushes('', 'com.example.game')).toEqual([]);
});

it('is always morning somewhere', () => {
  for (let hour = 0; hour < 24; hour++) {
    const now = new Date(Date.UTC(2026, 11, 30, hour, 20));
    const there = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: wakingPlace(now) });
    expect(there.format(now)).toBe('10');
  }
});
