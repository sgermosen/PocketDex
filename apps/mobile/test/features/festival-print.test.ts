/** What can go wrong when a poster is printed: a name that does not fit, ink that nobody can read, a picture that jumps. */
import { content, rawContentIn } from '@game/content';
import { describe, expect, it } from 'vitest';
import { LOOP_MS, stateOf } from '../../src/features/festival/life.ts';
import { colourOf, signsOn } from '../../src/features/festival/on-paper.ts';
import { pathOf } from '../../src/features/festival/path.ts';
import { stripOf } from '../../src/features/festival/prints/edge.ts';
import { PRINTED, printFor, printOf } from '../../src/features/festival/prints/index.ts';
import { SHEET } from '../../src/features/festival/prints/press.ts';
import type { Life } from '../../src/features/festival/prints/print.ts';
import { tied } from '../../src/features/festival/tied.ts';
import { canBeSet, headlineOf } from '../../src/features/festival/type/headline.ts';
import { contrast } from '../../src/ui/theme/colour-math.ts';

const PAPER = '#fbf0d6';
const CREAM = '#fffaf0';
/** The numbers of a path in the order in which they are drawn: M, L, C and Q with absolute places. */
const placesOf = (d: string): [number, number][] => {
  const numbers = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  return Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[2 * i]!, numbers[2 * i + 1]!]);
};
/** How many numbers a command of path data takes. */
const TAKES: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7 };
/** Every place where the pen stops, whatever command brought it there. */
const stopsOf = (d: string): [number, number][] => {
  const stops: [number, number][] = [];
  let [x, y] = [0, 0];
  let start = [0, 0] as [number, number];
  for (const [, command, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = command!.toLowerCase();
    const numbers = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (kind === 'z') [x, y] = start;
    for (let i = 0; i < numbers.length; i += TAKES[kind]!) {
      const [far, low] = numbers.slice(i, i + TAKES[kind]!).slice(kind === 'h' || kind === 'v' ? -1 : -2) as [
        number,
        number,
      ];
      const [left, top] = command === kind ? [x, y] : [0, 0];
      if (kind !== 'v') x = left + far;
      if (kind === 'v') y = top + far;
      else if (kind !== 'h') y = top + low;
      if (kind === 'm' && i === 0) start = [x, y];
      stops.push([x, y]);
    }
  }
  return stops;
};

describe('the prints', () => {
  it('exist for every festival of the game, each with an edge of its own', () => {
    expect([...PRINTED].sort()).toEqual(content.events.map(({ id }) => id).sort());
    const edges = content.events.map(({ id }) =>
      JSON.stringify(
        stripOf(id, { key: '#000000', second: '#111111', third: '#222222' }, { length: 300, wide: 16, down: false }),
      ),
    );
    expect(new Set(edges).size).toBe(edges.length);
  });

  it.each(PRINTED)('%s can be read: the ink on the paper, and the ribbon', (id) => {
    const { inks, layers } = printOf(id)!;
    expect(contrast(inks.key, PAPER)).toBeGreaterThan(7);
    expect(contrast(CREAM, inks.key)).toBeGreaterThan(7);
    expect(layers.length).toBeGreaterThan(1);
    expect(
      layers.some(({ life }) => life),
      'something in it lives',
    ).toBe(true);
  });

  it.each(['#ffcf6b', '#f2e6bf', '#1c2f63', '#d8583f', '#000000', '#ffffff'])(
    'a festival that nobody has printed gets ink that can be read, whatever its colour is (%s)',
    (accent) => {
      const made = { id: 'street-fair', theme: { icon: 'no-such-picture' } };
      const { inks } = printFor(made, { accent, sky: [accent, accent] });
      expect(contrast(inks.key, PAPER)).toBeGreaterThan(7);
    },
  );

  it('what lies on the paper has a colour that can be told from it, also for the moon', () => {
    for (const { id, theme } of content.events) {
      const { inks } = printOf(id)!;
      expect(contrast(colourOf(theme.accent!, inks), PAPER), id).toBeGreaterThan(1.2);
    }
    const { accent } = content.eventById.get('home-lights')!.theme;
    expect(colourOf(accent!, printOf('home-lights')!.inks), 'and it is that of the festival').toBe(accent);
  });

  it('clock and battery of the phone can be read above every poster', () => {
    for (const { id, theme } of content.events) {
      const [top] = theme.sky!;
      expect(contrast(top!, signsOn(top!) === 'light' ? '#ffffff' : '#000000'), id).toBeGreaterThan(5);
    }
    expect(signsOn(content.eventById.get('home-lights')!.theme.sky![0]!), 'a winter night').toBe('light');
    expect(signsOn(content.eventById.get('together-days')!.theme.sky![0]!), 'a warm afternoon').toBe('dark');
  });

  it.each([...PRINTED, 'street-fair'])(
    '%s: nothing ends in mid-air, what comes in from outside is cut where the print ends',
    (id) => {
      const { layers } =
        printOf(id) ?? printFor({ id, theme: { icon: 'sun' } }, { accent: '#d8583f', sky: ['#000000', '#ffffff'] });
      // rain has an edge of its own
      const free = layers
        .filter(({ life }) => life !== 'stream')
        .flatMap(({ marks }) => marks.filter(({ clip }) => !clip));
      expect(free.length).toBeGreaterThan(0);
      for (const { d } of free)
        for (const [x, y] of stopsOf(d)) {
          const where = `${Math.round(x)} ${Math.round(y)} in ${d.slice(0, 60)}`;
          expect(Math.min(x, y, SHEET.width - x, SHEET.height - y), where).toBeGreaterThanOrEqual(0);
        }
    },
  );

  it('rain falls without a jump: after its whole way it looks as in the beginning', () => {
    for (const id of PRINTED)
      for (const { life, by, marks } of printOf(id)!.layers) {
        if (life !== 'stream') continue;
        const [x, y] = by!;
        const starts = marks.flatMap(({ d }) =>
          [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map(([, a, b]) => [Number(a), Number(b)] as const),
        );
        const seen = ([a, b]: readonly [number, number]): boolean =>
          a > 0 && a < SHEET.width && b > 0 && b < SHEET.height;
        const has = ([a, b]: readonly [number, number]): boolean =>
          starts.some(([c, d]) => Math.abs(a - c) < 0.2 && Math.abs(b - d) < 0.2);
        for (const start of starts.filter(seen))
          expect(has([start[0] - x, start[1] - y]), `${id}: ${start}`).toBe(true);
        for (const [a, b] of starts) if (seen([a + x, b + y])) expect(has([a + x, b + y])).toBe(true);
      }
  });

  it('a drop is gone before the next one touches it', () => {
    for (const id of PRINTED)
      for (const { life, by, marks } of printOf(id)!.layers) {
        if (life !== 'pass') continue;
        const [x, y] = by!;
        const way = Math.hypot(x, y);
        for (const { d } of marks) {
          const along = stopsOf(d).map(([a, b]) => (a * x + b * y) / way);
          expect(Math.max(...along) - Math.min(...along), `${id}: ${d.slice(0, 40)}`).toBeLessThan(way / 2);
        }
      }
  });

  it('what is hot steams all the time: while one wisp begins again, another one is there', () => {
    const steaming = PRINTED.filter((id) => printOf(id)!.layers.some(({ life }) => life === 'rise'));
    expect(steaming).toEqual(expect.arrayContaining(['harvest-thanks', 'kind-masks']));
    for (const id of steaming) {
      const wisps = printOf(id)!.layers.filter(({ life }) => life === 'rise');
      for (let time = 0; time < 1; time += 1 / 480)
        expect(Math.max(...wisps.map(({ after = 0 }) => stateOf('rise', time, after, 0).alpha)), id).toBeGreaterThan(
          0.9,
        );
    }
  });
});

describe('what lives in a print', () => {
  const lives: Life[] = ['sway', 'flicker', 'bob', 'hop', 'twinkle', 'stream', 'pass', 'rise'];
  it.each(lives)('%s ends where it begins, so that nobody sees the seam', (life) => {
    for (const after of [0, 0.33, 0.5]) {
      const [first, last] = [stateOf(life, 0, after, 0), stateOf(life, 1, after, 0)];
      for (const part of ['turn', 'wide', 'high', 'up', 'alpha', 'way'] as const)
        expect(last[part], part).toBeCloseTo(first[part], 6);
    }
  });
  it('a wheel has made a twelfth of its round by then', () => {
    expect(stateOf('turn', 1, 0, 0).turn - stateOf('turn', 0, 0, 0).turn).toBe(30);
  });
  it('nothing blinks: nobody gets dizzy or worse', () => {
    for (const life of [...lives, 'turn'] as const) {
      const alphas = Array.from({ length: 2_400 }, (_, i) => stateOf(life, i / 2_400, 0, 1).alpha);
      let turns = 0;
      for (let i = 2; i < alphas.length; i++)
        if ((alphas[i]! - alphas[i - 1]!) * (alphas[i - 1]! - alphas[i - 2]!) < 0) turns++;
      // two turns are one flash; three flashes in a second are the limit
      expect(turns / 2 / (LOOP_MS / 1_000), life).toBeLessThan(1);
    }
  });
});

describe('the name in wooden letters', () => {
  const names = (['en', 'es'] as const).flatMap((language) =>
    rawContentIn(language).events.map(({ id, name }) => [name, id] as const),
  );
  it.each(names)('"%s" fills its line on every phone', (name, id) => {
    expect(canBeSet(name)).toBe(true);
    const { bend } = printOf(id)!;
    for (const width of [240, 295, 340, 625]) {
      const { letters, top, height } = headlineOf(name, { width, room: Math.min(190, width * 0.345), bend });
      const places = placesOf(letters);
      const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(...xs)).toBeLessThanOrEqual(width + 0.5);
      // on a tablet the picture is more important, and stars fill what the letters leave free
      const least = width > 600 ? 0.8 : 0.9;
      expect(Math.max(...xs) - Math.min(...xs), 'from side to side').toBeGreaterThan(width * least);
      // nothing is cut above or below
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(top - 0.1);
      expect(Math.max(...ys)).toBeLessThanOrEqual(top + height + 0.1);
      expect(Math.abs(top)).toBeLessThan(6);
      expect(height, `${width}`).toBeLessThan(width * 0.5);
    }
  });
  it('leaves names to the phone that have letters which nobody has cut', () => {
    expect(canBeSet('お祭り')).toBe(false);
    expect(canBeSet(' ')).toBe(false);
    expect(canBeSet("Grandma's Fair"), 'typed on a keyboard').toBe(true);
  });
});

describe('the lines of a poster', () => {
  it('do not end with a word of one letter, or with the first small word of a sentence', () => {
    expect(tied('Sé quien quieras. Eso sí: vuelve para la sopa.')).toBe(
      'Sé quien quieras. Eso\u00a0sí: vuelve para la\u00a0sopa.',
    );
    expect(tied('se derrite igual. ¿Y dónde? Por allá, y a nadie le importa')).toBe(
      'se derrite igual. ¿Y\u00a0dónde? Por\u00a0allá, y\u00a0a\u00a0nadie le\u00a0importa',
    );
  });
  it('do not end with a number: it stays with what it counts', () => {
    expect(tied('Encuentra la debilidad 3 veces. Todo el mundo tiene una.')).toBe(
      'Encuentra la debilidad 3\u00a0veces. Todo el mundo tiene\u00a0una.',
    );
    expect(tied('It is only 12 kilometres away'), 'a long word is free').toBe('It is only 12 kilometres away');
  });
  it('do not leave a short word alone at the end', () => {
    expect(tied('Yes, over the costume. Yes, with a hat.')).toBe('Yes, over the costume. Yes, with\u00a0a\u00a0hat.');
    expect(tied('But Put a Coat On')).toBe('But Put a\u00a0Coat\u00a0On');
    expect(tied('¿Cuál es la más azul?')).toBe('¿Cuál es la\u00a0más\u00a0azul?');
    expect(tied('Big Shoes'), 'two words are free').toBe('Big Shoes');
  });
  it('leave long words free, or all letters would have to become smaller for one pair of them', () => {
    for (const free of [
      'Los Guardafaroles aprenden',
      'A Paraguicienta le encantó verte',
      'pan y Paraguicienta',
      'Ellas también cuentan.',
    ])
      expect(tied(free)).toBe(free);
  });
  it('still say the same', () => {
    for (const language of ['en', 'es'] as const)
      for (const { tagline, description, quests } of rawContentIn(language).events)
        for (const words of [tagline, description, ...quests.flatMap(({ title, text }) => [title, text])])
          expect(tied(words).replaceAll('\u00a0', ' ')).toBe(words);
  });
});

describe('the path', () => {
  const SHEETS = [
    [246, 76],
    [298, 88],
    [600, 112],
  ] as const;
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('has room for %i tasks, side by side and one below the other', (count) => {
    for (const [width, size] of SHEETS) {
      const { stops, line, height } = pathOf(count, { width, size });
      expect(stops).toHaveLength(count);
      for (const [x, y] of stops) {
        expect(x - size / 2).toBeGreaterThanOrEqual(-0.5);
        expect(x + size / 2).toBeLessThanOrEqual(width + 0.5);
        expect(y - size / 2).toBeGreaterThanOrEqual(-0.5);
        expect(y + size / 2).toBeLessThan(height);
      }
      stops.forEach(([x, y], i) => {
        for (const [a, b] of stops.slice(i + 1)) expect(Math.hypot(x - a, y - b)).toBeGreaterThanOrEqual(size);
      });
      // it leads on to what lies below, in the middle
      const [x, y] = placesOf(line).at(-1)!;
      expect(x).toBe(width / 2);
      expect(y).toBeGreaterThan(height);
    }
  });
  /** Many points of the road, one after the other. from = a corner of its line. */
  const along = (line: string, from = 0): Array<[number, number]> => {
    const places = placesOf(line);
    const points: Array<[number, number]> = [];
    for (let i = from; i + 3 < places.length; i += 3)
      for (let share = 0; share <= 1; share += 0.05) {
        const at = (axis: 0 | 1): number =>
          (1 - share) ** 3 * places[i]![axis] +
          3 * (1 - share) ** 2 * share * places[i + 1]![axis] +
          3 * (1 - share) * share ** 2 * places[i + 2]![axis] +
          share ** 3 * places[i + 3]![axis];
        points.push([at(0), at(1)]);
      }
    return points;
  };
  const HALF_OF_THE_ROAD = 12.5;
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('is not cut off at a side when it turns, with %i tasks', (count) => {
    for (const [width, size] of SHEETS)
      for (const [x] of along(pathOf(count, { width, size }).line)) {
        expect(x - HALF_OF_THE_ROAD, `${width}`).toBeGreaterThan(1);
        expect(x + HALF_OF_THE_ROAD, `${width}`).toBeLessThan(width - 1);
      }
  });
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('goes on from the last of %i tasks without running into another one', (count) => {
    for (const [width, size] of SHEETS) {
      const { stops, line } = pathOf(count, { width, size });
      const [last] = stops.slice(-1);
      const from = placesOf(line).findIndex(([x, y]) => Math.hypot(x - last![0], y - last![1]) < 0.1);
      for (const [a, b] of along(line, from))
        for (const [x, y] of stops.slice(0, -1))
          expect(Math.hypot(a - x, b - y), `${width}`).toBeGreaterThan(size / 2 + HALF_OF_THE_ROAD);
    }
  });
  it('is not there when a festival has no tasks', () => {
    expect(pathOf(0, { width: 298, size: 88 })).toEqual({ stops: [], line: '', height: 0 });
  });
});
