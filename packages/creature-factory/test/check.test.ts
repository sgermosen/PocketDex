import { describe, expect, it } from 'vitest';
import { checkLook, examineLook, type Look, likeness } from '../src/index.ts';
import { exampleRecipes, readRecipe } from '../src/node/recipes.ts';

const good = (): Look => ({
  id: 'pip',
  pal: { a: '#f2b14c', b: '#e4574c' },
  parts: [
    { id: 'body', shape: 'ball', r: [0.5, 0.46, 0.45], at: [0, 0.6, 0], c: ['a-8', 'a+8'] },
    { use: 'foot', c: 'b' },
  ],
  face: { eye: 'round', mouth: 'smile' },
});
type Change = (look: Look & { parts: Record<string, unknown>[]; face: Record<string, unknown> }) => void;

function messages(change: Change, options?: Parameters<typeof checkLook>[2]): string[] {
  const look = structuredClone(good()) as Parameters<Change>[0];
  change(look);
  return checkLook(look, 'pip', options).map((p) => `${p.level}: ${p.message}`);
}

describe('the checker of recipes', () => {
  it('has nothing to say about a good one', () => {
    expect(messages(() => {})).toEqual([]);
  });

  it.each<[string, Change, RegExp]>([
    [
      'a kit part that does not exist',
      (l) => l.parts.push({ use: 'umbrela' }),
      /error: umbrela: unknown kit part "umbrela": did you mean "umbrella"\?/i,
    ],
    [
      'a slab without an outline',
      (l) => l.parts.push({ id: 'wall', shape: 'slab' }),
      /error: wall: "slab" needs "out": name of an outline/,
    ],
    ['a finish', (l) => Object.assign(l.parts[0], { mat: 'velvett' }), /error: body\.mat: unknown finish "velvett"/i],
    [
      'a paint',
      (l) => Object.assign(l.parts[0], { paint: [{ p: 'dotz', c: 'b' }] }),
      /error: body\.paint: unknown paint "dotz": did you mean "dots"\?/i,
    ],
    ['a shape', (l) => l.parts.push({ shape: 'tub' }), /error: tub: unknown shape "tub": did you mean "tube"/i],
    [
      'a shape of other programs',
      (l) => l.parts.push({ shape: 'cube' }),
      /error: cube: there is no "cube", take a "ball" with "sq": 5/,
    ],
    [
      'an outline',
      (l) => l.parts.push({ shape: 'slab', out: 'hart' }),
      /error: slab: unknown outline "hart": did you mean "heart"/i,
    ],
    ['a socket', (l) => l.parts.push({ use: 'bow', on: 'nek' }), /error: bow\.on: unknown socket "nek"/i],
    [
      'a beak that points to the sky',
      (l) => l.parts.push({ use: 'beak', at: [0, 1, 0.5], rot: [10, 0, 0] }),
      /error: beak: with "at" it points to the sky; "rot": \[90, 0, 0\] turns it to the viewer/,
    ],
    ['an option', (l) => l.parts.push({ use: 'foot', colour: 'a' }), /error: foot: unknown option "colour"/i],
    [
      'a kind of eye',
      (l) => Object.assign(l.face, { eye: 'rund' }),
      /error: face\.eye: unknown kind of eye "rund": did you mean "round"/i,
    ],
    [
      'a mouth',
      (l) => Object.assign(l.face, { mouth: 'smirrk' }),
      /error: face\.mouth: unknown mouth "smirrk": did you mean "smirk"/i,
    ],
    [
      'a letter that is not in the palette',
      (l) => Object.assign(l.parts[1], { c: 'k' }),
      /error: foot\.c: colour "k" is not in the palette \(it has a, b\)/,
    ],
    [
      'something that is no colour',
      (l) => Object.assign(l.pal, { b: 'red' }),
      /error: pal\.b: "red" is not a colour like "#f2b14c"/,
    ],
    [
      'words where numbers belong',
      (l) => Object.assign(l.parts[0], { r: 'big' }),
      /error: body\.r: expected a number or a list of numbers, found "big"/,
    ],
    [
      'a mouth line as wide as the mouth',
      (l) => Object.assign(l.face, { line: 1.2 }),
      /error: face\.line: 1\.2 is not between 0\.04 and 0\.3/,
    ],
    [
      'an eye tilted in degrees',
      (l) => Object.assign(l.face, { eye: { kind: 'cat', shape: { tilt: -8 } } }),
      /error: face\.eye\.shape\.tilt: -8 is not between -0\.5 and 0\.5/,
    ],
    ['no face', (l) => delete (l as Partial<Look>).face, /error: The face is missing/],
    ['no body', (l) => Object.assign(l.parts[0], { id: 'trunk' }), /error: One part needs "id": "body"/],
    ['no palette', (l) => delete (l as Partial<Look>).pal, /error: The palette is missing/],
    ['a wrong id', (l) => Object.assign(l, { id: 'pop' }), /error: "id" is "pop", but the file is called "pip"/],
    [
      'a part on something that comes later',
      (l) => l.parts.unshift({ use: 'bow', on: { p: 'hat' } }),
      /error: bow\.on: there is no part "hat" above this one/,
    ],
    [
      'a relative that does not exist',
      (l) => Object.assign(l, { extends: 'pap' }),
      /error: "pip" extends the unknown recipe "pap"/,
    ],
  ])('explains %s', (_, change, expected) => {
    expect(messages(change, { find: () => undefined }).join('\n')).toMatch(expected);
  });

  it.each<[string, Change, RegExp]>([
    [
      'floats',
      (l) => l.parts.push({ id: 'moon', shape: 'ball', r: 0.1, at: [0.9, 1.4, 0] }),
      /warning: "moon" floats 0\.\d+ away from the rest/,
    ],
    [
      'is swallowed',
      (l) => l.parts.push({ id: 'heart', shape: 'ball', r: 0.1, at: [0, 0.6, 0] }),
      /warning: "heart" is swallowed by other parts/,
    ],
    [
      'covers an eye',
      (l) => l.parts.push({ id: 'fringe', shape: 'ball', r: [0.4, 0.14, 0.2], at: [0, 0.62, 0.42] }),
      /warning: "fringe" covers \d+ % of the eye/,
    ],
    [
      'hangs into the ground',
      (l) =>
        l.parts.push({
          id: 'tail',
          shape: 'tube',
          path: [
            [0, 0.5, -0.3],
            [0, -0.3, -0.6],
          ],
          r: 0.08,
        }),
      /warning: "tail" reaches 0\.\d+ below the ground/,
    ],
    [
      'turns around the wrong point',
      (l) => l.parts.push({ id: 'flag', move: ['sway', 9, 1], parts: [{ shape: 'ball', r: 0.1, at: [0, 1.1, 0] }] }),
      /warning: "flag" moves around a point 1\.00 away from it/,
    ],
  ])('notices a part that %s', (_, change, expected) => {
    expect(messages(change).join('\n')).toMatch(expected);
  });

  it('lets smoke rise from wherever it is', () => {
    const smoke =
      (move: unknown[]): Change =>
      (l) =>
        l.parts.push({ id: 'smoke', move, parts: [{ shape: 'ball', r: 0.1, at: [0, 1.1, 0] }] });
    expect(messages(smoke(['bob', 0.02, 0.4]))).toEqual([]);
    expect(messages(smoke(['pulse', 0.2, 0.4])).join()).toMatch(/moves around a point/);
  });

  it('knows that a kit part without its mirror leaves the other side free', () => {
    const arm = (id: string | undefined, x: number, mirror?: boolean) => ({ id, use: 'arm', at: [x, 0.6, 0], mirror });
    const two: Change = (l) => l.parts.push(arm(undefined, 0.4, false), arm('armL', -0.4, false));
    expect(messages(two).join()).not.toMatch(/used twice/);
    const three: Change = (l) => l.parts.push(arm(undefined, 0.4), arm('armL', -0.4, false));
    expect(messages(three).join()).toMatch(/warning: armL: the id "armL" is used twice/);
  });

  it('understands a colour that is made lighter or darker several times', () => {
    expect(messages((l) => l.parts.push({ use: 'leaf', on: 'top', c: 'b-12' }))).toEqual([]);
  });

  it('finds a colour that a part of the kit takes by itself', () => {
    const bow: Change = (l) => {
      l.pal = { a: '#f2b14c' };
      l.parts[1] = { use: 'foot', c: 'a' };
      l.parts.push({ use: 'bow' });
    };
    expect(messages(bow).join('\n')).toMatch(/error: bow: Unknown colour "b"/);
  });

  it('knows the joints of a tail', () => {
    const tail = {
      id: 'tail',
      shape: 'tube',
      path: [
        [0, 0.5, -0.4],
        [0, 0.6, -0.7],
        [0, 0.8, -0.9],
      ],
      r: 0.08,
      chain: 2,
    };
    const bell =
      (bone: string): Change =>
      (l) => {
        l.parts.push(tail, { id: 'bell', shape: 'ball', r: 0.08, at: [0, 0.8, -0.9], c: 'b', bone });
      };
    expect(messages(bell('tail')).join('\n')).toMatch(/error: .*Unknown bone "tail".*tail_0, tail_1/);
    expect(messages(bell('tail_1'))).toEqual([]);
  });

  it('counts triangles and joints', () => {
    const balls = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        shape: 'ball',
        r: 0.1,
        at: [0.4 * Math.cos(i), 0.6 + 0.3 * Math.sin(i), 0.3],
        nu: 40,
        nv: 30,
      }));
    expect(messages((l) => l.parts.push(...balls(60))).join('\n')).toMatch(
      /error: far too many parts: about \d+,000 triangles instead of 7000/,
    );
    const swinging = Array.from({ length: 11 }, (_, i) => ({
      id: `bell${'abcdefghijk'[i]}`,
      shape: 'ball',
      r: 0.07,
      at: [0.1 * i - 0.5, 1.02, 0],
      move: ['sway', 9, 1],
      loose: true,
    }));
    expect(messages((l) => l.parts.push(...swinging)).join('\n')).toMatch(
      /warning: more moving parts than the 12 joints allow; these will stand still: bell/,
    );
  });

  it('says how coarse everything gets when there are very many parts, and where the triangles are', () => {
    const pearls = (n: number) => ({
      id: 'pearls',
      parts: Array.from({ length: n }, (_, i) => ({
        shape: 'ball',
        r: 0.05,
        at: [0.5 * Math.sin(i), 0.4 + 0.004 * i, -0.45 * Math.abs(Math.cos(i))],
        nu: 16,
        nv: 12,
      })),
    });
    expect(messages((l) => l.parts.push(pearls(20)))).toEqual([]);
    expect(messages((l) => l.parts.push(pearls(140)))).toEqual([
      expect.stringMatching(
        /^warning: so many parts that all are built at 2\d % of their detail to fit into 7000 triangles; most of them are in "pearls", "body", "foot/,
      ),
    ]);
  });

  it('says when patterns get blurred, and which parts take most of the paint', () => {
    const walls = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `wall${'abcdef'[i]}`,
        shape: 'slab',
        out: 'rect',
        size: [2.6, 2.2],
        at: [0, 1.2, -0.5 - i * 0.05],
        paint: [{ p: 'dots', c: 'b', nu: 3 + i }],
        loose: true,
      }));
    expect(messages((l) => l.parts.push(...walls(1))).join('\n')).not.toMatch(/sharp/);
    expect(messages((l) => l.parts.push(...walls(6))).join('\n')).toMatch(
      /warning: so many painted parts that patterns are \d+ % sharp; the largest are "wall/,
    );
  });

  it('leaves boats in the water, but not above it', () => {
    const boat = (y: number) => ({ pal: { a: '#f2b14c' }, parts: [{ shape: 'ball', r: 0.4, at: [0, y, 0] }] });
    const said = (y: number, onWater: boolean) =>
      checkLook(boat(y), 'boat', { kind: 'props', onWater }).map((p) => p.message);
    expect(said(0.2, true)).toEqual([]);
    expect(said(0.5, true)[0]).toMatch(/^the model hovers 0\.10 above the water/);
    expect(said(0.5, false)[0]).toMatch(/^the model hovers 0\.10 above the ground/);
  });

  it('knows that a letter in a bottle does not float, nor the slippers of somebody who hovers', () => {
    const letter = { id: 'letter', shape: 'ball', r: 0.06, at: [0.9, 1.1, 0] };
    const bottle = { id: 'bottle', shape: 'ball', r: 0.3, at: [0.72, 1, 0], mat: 'glass' };
    expect(messages((l) => l.parts.push(letter)).join()).toMatch(/"letter" floats/);
    expect(messages((l) => l.parts.push(bottle, letter)).join()).not.toMatch(/floats/);
    const slipper = { id: 'slipper', bone: 'ground', shape: 'ball', r: 0.1, at: [0, 0.1, 0.9] };
    expect(messages((l) => l.parts.push(slipper)).join()).toMatch(/"slipper" floats/);
    const hovers: Change = (l) => {
      l.parts.push(slipper);
      l.life = { float: 0.3 };
    };
    expect(messages(hovers).join()).not.toMatch(/floats/);
  });

  it('looks at the picture in the album: nobody hides the face with what they lift', () => {
    const sign =
      (cheer: number): Change =>
      (l) => {
        l.parts.push({
          id: 'sign',
          at: [0, 0.35, 0.35],
          cheer: [cheer, 0, 0],
          parts: [
            {
              shape: 'tube',
              path: [
                [0, 0, 0],
                [0, -0.05, 0.4],
              ],
              r: 0.05,
            },
            { shape: 'ball', r: [0.2, 0.16, 0.05], at: [0, -0.05, 0.42] },
          ],
        });
      };
    expect(messages(sign(-60)).join('\n')).toMatch(/warning: in the album "sign" covers \d+ % of the mouth/);
    expect(messages(sign(0))).toEqual([]);
    const still: Change = (l) => {
      sign(-60)(l);
      l.portrait = { clip: 'idle', at: 0 };
    };
    expect(messages(still)).toEqual([]);
  });

  describe('warnings that somebody has decided about', () => {
    const fringe =
      (meant: string[], width = 0.4): Change =>
      (l) => {
        l.parts.push({ id: 'fringe', shape: 'ball', r: [width, 0.14, 0.2], at: [0, 0.62, 0.42] });
        l.meant = meant;
      };
    const [first] = messages(fringe([])).map((m) => m.replace('warning: ', ''));
    const both = [...new Set(messages(fringe([])).map((m) => m.replace('warning: ', '')))];

    it('are not said again, with or without the quotes', () => {
      expect(first).toMatch(/^"fringe" covers \d+ % of the (eye|mouth)$/);
      expect(messages(fringe(both))).toEqual([]);
      expect(messages(fringe(both.map((m) => m.replaceAll('"', ''))))).toEqual([]);
    });

    it('are repeated without the advice that follows them', () => {
      const flag: Change = (l) =>
        l.parts.push({ id: 'flag', move: ['sway', 9, 1], parts: [{ shape: 'ball', r: 0.1, at: [0, 1.1, 0] }] });
      expect(messages(flag).join()).toMatch(/away from it: place it with "at" or set "pivot"/);
      const decided = (text: string) =>
        messages((l) => {
          flag(l);
          l.meant = [text];
        });
      expect(decided('flag moves around a point 1.00 away from it')).toEqual([]);
      expect(decided('flag moves around a point')).toHaveLength(2);
    });

    it('do no harm when they are no list', () => {
      expect(messages((l) => Object.assign(l, { meant: 'fringe covers it' }))).toEqual([
        expect.stringMatching(/^error: .*meant/),
      ]);
      expect(messages((l) => Object.assign(l, { meant: [7, null] }))).toEqual([
        expect.stringMatching(/^error: .*meant/),
      ]);
    });

    it('come back when it gets worse', () => {
      const once = both.map((m) => m.replace(/\d+ %/, '10 %'));
      expect(messages(fringe(once))[0]).toMatch(
        /^warning: "fringe" covers \d\d+ % .*\(more or less than what is "meant"\)$/,
      );
    });

    it('are named when they are not true any more', () => {
      expect(messages((l) => Object.assign(l, { meant: ['hat covers 20 % of the eye'] }))).toEqual([
        'warning: "meant" is about something that is not so any more: hat covers 20 % of the eye',
      ]);
    });

    it('are only warnings: a broken recipe stays broken', () => {
      const broken: Change = (l) => {
        l.parts.push({ use: 'umbrela' });
        l.meant = messages((x) => x.parts.push({ use: 'umbrela' })).map((m) => m.replace('error: ', ''));
      };
      expect(messages(broken)[0]).toMatch(/^error: umbrela/);
    });

    it('belong to one recipe and not to its relatives', () => {
      const base = structuredClone(good()) as Parameters<Change>[0];
      fringe(both)(base);
      const child = { id: 'pop', extends: 'pip', pal: { a: '#88c0f0' } };
      expect(checkLook(child, 'pop', { find: () => base }).map((p) => p.message)).toEqual(
        checkLook({ ...base, id: 'pop', meant: [] }, 'pop').map((p) => p.message),
      );
      expect(both.length).toBeGreaterThan(0);
    });
  });

  it('compares the colours with those of the species and the outline with other recipes', () => {
    expect(messages(() => {}, { tint: ['#e4574c'] })).toEqual([]);
    expect(messages(() => {}, { tint: ['#3050d0'] }).join('\n')).toMatch(
      /warning: no colour of the palette is close to #3050d0/,
    );
    const { silhouette } = examineLook(good(), 'pip');
    expect(messages(() => {}, { others: new Map([['pap', silhouette!]]) }).join('\n')).toMatch(
      /warning: its outline is 100 % the same as "pap"/,
    );
    expect(messages(() => {}, { others: new Map([['pip', silhouette!]]) })).toEqual([]);
  });

  it('never throws, whatever it is given', () => {
    for (const rubbish of [
      null,
      3,
      'x',
      [],
      {},
      { pal: 4, parts: {} },
      { pal: { a: '#fff' }, parts: [null, 3, { shape: 'tube' }], face: 3 },
    ]) {
      const problems = checkLook(rubbish, 'pip');
      expect(
        problems.some((p) => p.level === 'error'),
        JSON.stringify(rubbish),
      ).toBe(true);
    }
  });

  it('things and wearables need neither a body nor a face', () => {
    const lamp = { pal: { a: '#f2b14c' }, parts: [{ shape: 'ball', r: 0.4, at: [0, 0.4, 0], c: 'a' }] };
    expect(checkLook(lamp, 'lamp', { kind: 'props' })).toEqual([]);
    expect(checkLook(lamp, 'lamp').map((p) => p.message.slice(0, 30))).toEqual([
      'One part needs "id": "body": a',
      'The face is missing: every cre',
    ]);
  });
});

describe('the finished examples', () => {
  const recipes = exampleRecipes();
  const all = new Map(recipes.map((r) => [r.id, readRecipe(r)]));
  const outlines = new Map(recipes.map((r) => [r.id, examineLook(all.get(r.id), r.id, { find: (id) => all.get(id) })]));

  it.each(recipes.map((r) => r.id))('%s has no errors', (id) => {
    expect(outlines.get(id)?.problems.filter((p) => p.level === 'error')).toEqual([]);
  });

  it('look different from each other', () => {
    const shapes = [...outlines].flatMap(([id, { silhouette }]) => (silhouette ? [{ id, silhouette }] : []));
    for (const a of shapes) {
      for (const b of shapes) {
        if (a.id < b.id && !(a.id === 'candelina' && b.id === 'wickling')) {
          expect(likeness(a.silhouette, b.silhouette), `${a.id} and ${b.id}`).toBeLessThan(0.93);
        }
      }
    }
  });
});
