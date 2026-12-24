import { lerp } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { definePart } from './part.ts';

/** Things around the head: night cap, headphones, glass bubble, glasses. */
export const nightcap = definePart({
  about: 'night cap: fluffy cuff, soft cone that falls to one side, pom-pom',
  place: { id: 'cap' },
  args: {
    R: arg.maybe.number('radius of the opening; fits the head when left out'),
    dir: arg.number(1, "falls to the viewer's right (1) or left (-1)"),
    c: arg.fade('b', 'colour'),
    trim: arg.color('#ffffff', 'colour of cuff and pom-pom'),
    pom: arg.number(0.1, 'radius of the pom-pom'),
    path: arg.maybe.points('own curve of the cone'),
    radii: arg.maybe.numbers('own radii of the cone'),
    bands: arg.maybe.bands('rings'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { dir: 1 },
  make({ R: given, dir: k, c, trim, pom, path, radii, bands, paint, mat, free }, fit) {
    const R = given ?? (free ? fit.hatSize * 1.25 : 0.34);
    const line = path ?? [
      [0, 0, 0],
      [k * 0.02, 0.2, -0.02],
      [k * 0.16, 0.42, -0.02],
      [k * 0.42, 0.46, 0],
      [k * 0.62, 0.28, 0.04],
      [k * 0.68, 0.04, 0.08],
    ];
    const end = line[line.length - 1];
    const parts: PartSpec[] = [
      {
        id: 'capCone',
        shape: 'tube',
        path: line,
        r: radii ?? [R * 0.98, R * 0.92, R * 0.68, R * 0.42, R * 0.25, R * 0.12],
        caps: [0.2, 0.6],
        c,
        bands,
        paint,
        mat,
        chain: 3,
        wave: ['dangle', 9, 0.4, 0, 2],
        nv: 20,
      },
      {
        shape: 'fluff',
        r: [R * 1.12, 0.085, R * 1.12],
        bumps: 34,
        amp: 0.2,
        width: 2.3,
        c: trim,
        mat: 'flock',
        nu: 34,
        nv: 10,
      },
      {
        shape: 'fluff',
        r: pom,
        bumps: 14,
        amp: 0.3,
        at: [end[0], end[1] - 0.07, end[2]],
        c: trim,
        mat: 'flock',
        nu: 18,
        nv: 12,
        bone: 'capCone_2',
      },
    ];
    return { on: { at: 'top', sink: fit.top - fit.seat(R) }, parts };
  },
});

export const headphones = definePart({
  about: 'headphones: band across the head and two cushioned cups, fitted to the head',
  place: { id: 'phones' },
  args: {
    w: arg.maybe.number('half width of the head'),
    h: arg.maybe.number('height of the band above the cups'),
    cup: arg.number(0.17, 'radius of the cups'),
    c: arg.color('b', 'colour'),
    dark: arg.color('#3a3346', 'colour of the cushions'),
    ring: arg.maybe.color('ring on the cups'),
  },
  example: { ring: 'b+30' },
  make({ cup: r, c, dark, ring, free, at: given, ...size }, fit) {
    const { face } = fit;
    const at = given ?? [face.x, face.y + 0.03, fit.section(face.y).z];
    const w = size.w ?? (free ? fit.reach(at, 0) : 0.56);
    const h = size.h ?? (free ? fit.reach(at, 90) : 0.5);
    const arc = Array.from({ length: 7 }, (_, i) => {
      const t = (i / 6) * Math.PI;
      if (!free) return [-Math.cos(t) * (w + 0.03), Math.sin(t) * h, 0];
      // an arc, but never through a corner of the head
      const oval = 0.97 / Math.hypot(Math.cos(t) / w, Math.sin(t) / h);
      const reach = Math.max(fit.reach(at, 180 - (t * 180) / Math.PI), oval) + 0.036;
      return [-Math.cos(t) * reach, Math.sin(t) * reach, 0];
    });
    const cushion: PartSpec = {
      shape: 'lathe',
      prof: [
        [0, -0.075],
        [r * 0.78, -0.075, 0.03],
        [r * 0.95, -0.02, 0.03],
        [r * 0.95, 0.02, 0.02],
        [r * 0.8, 0.045],
      ],
      rot: [90, 0, 0],
      c: dark,
      mat: 'matte',
    };
    const shell: PartSpec = {
      shape: 'lathe',
      prof: [
        [r * 0.9, 0],
        [r * 1.02, 0.02, 0.02],
        [r, 0.075, 0.035],
        [r * 0.7, 0.105, 0.03],
        [r * 0.62, 0.085, 0.015],
        [0, 0.085],
      ],
      rot: [90, 0, 0],
      c,
      ...(ring ? { bands: [[0.62, 1, ring]] } : {}),
      mat: 'gloss',
    };
    const padding = arc.slice(2, 5).map(([x, y]) => [x * 0.96, y * 0.96 - 0.012, 0]);
    const band = { shape: 'tube', up: [0, 0, 1], nu: 10 };
    return {
      at,
      parts: [
        { ...band, path: arc, r: 0.036, asp: [1.5, 0.75], c, mat: 'gloss', nv: 22, capSeg: 2 },
        { ...band, path: padding, r: 0.045, asp: [1.5, 0.7], c: dark, mat: 'matte', nv: 10, capSeg: 3 },
        { id: 'cup', mirror: true, at: [w + 0.035, -0.03, 0], rot: [0, 90, 0], parts: [cushion, shell] },
      ],
    };
  },
});

export const bubble = definePart({
  about: 'glass bubble with a locking collar around the head: astronaut, fish bowl, snow globe',
  place: { id: 'bubble' },
  args: {
    R: arg.maybe.number('radius of the glass; holds the head when left out'),
    r: arg.maybe.numbers('[x, y, z] radii instead of R'),
    collar: arg.maybe.number('radius of the collar'),
    collarY: arg.maybe.number('height of the collar relative to the middle'),
    glass: arg.color('#dff2ff', 'tint of the glass'),
    alpha: arg.number(0.08, 'opacity of the glass'),
    c: arg.color('#f4f1ea', 'colour of the collar'),
    trim: arg.maybe.color('second ring below the collar'),
  },
  example: { trim: 'b' },
  make({ r, glass, alpha, c, trim, free, at: given, ...size }, fit) {
    const { neck, top } = fit;
    const middle = lerp(neck, top, 0.5);
    const at = given ?? [fit.face.x, middle, fit.section(middle).z];
    const R = size.R ?? (free ? fit.enclose(at, neck) + 0.07 : 0.55);
    const y = size.collarY ?? (free ? neck - middle : -R * 0.78);
    const collar = size.collar ?? (free ? Math.sqrt(Math.max(0.02, R * R - y * y)) * 0.98 : 0.36);
    return {
      at,
      parts: [
        { shape: 'ball', r: r ?? R, c: glass, mat: 'glass', alpha, nu: 32, nv: 20 },
        { shape: 'ring', R: collar, r: 0.062, asp: [1, 1.05], sec: 3, at: [0, y, 0], c, mat: 'gloss' },
        ...(trim
          ? [{ shape: 'ring', R: collar + 0.012, r: 0.03, at: [0, y - 0.072, 0], c: trim, mat: 'gloss', nv: 8 }]
          : []),
      ],
    };
  },
});

export const glasses = definePart({
  about: 'glasses in front of the eyes',
  place: { id: 'glasses' },
  args: {
    r: arg.maybe.number('radius of a lens; follows the eyes when left out'),
    gap: arg.maybe.number('distance of the lenses; follows the eyes when left out'),
    t: arg.number(0.016, 'thickness of the frame'),
    back: arg.maybe.number('length of the temples'),
    out: arg.choice('circle', [], 'outline of the lenses'),
    c: arg.color('b', 'colour'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: {},
  make({ t, out, c, mat, free, at: given, ...size }, fit) {
    const { face } = fit;
    const skin = (x: number) => fit.front(face.x + x, face.y, fit.faceSkin);
    const r = size.r ?? (free ? face.size * 0.8 : 0.14);
    const x = (size.gap ?? (free ? face.gap : 0.4)) / 2;
    const nose = skin(0) ?? fit.section(face.y).front;
    const at = given ?? [face.x, face.y, Math.max(nose + t * 1.5, (skin(x) ?? nose) + 0.045)];
    const back = size.back ?? (free ? at[2] - (skin(x + r * 1.25) ?? fit.section(face.y).z) + 0.03 : 0.3);
    const side = (k: number): PartSpec[] => [
      {
        shape: 'loop',
        out,
        size: [r * 2, r * 2],
        r: t,
        at: [k * x, 0, 0],
        rot: [0, k * 12, 0],
        c,
        mat,
        nu: 28,
        nv: 7,
      },
      {
        shape: 'tube',
        path: [
          [k * (x + r * 0.96), 0.02, -0.03],
          [k * (x + r * 1.25), 0.03, -back * 0.4],
          [k * (x + r * 1.25), 0.02, -back],
        ],
        r: t * 0.9,
        c,
        mat,
        nu: 7,
        nv: 7,
      },
    ];
    const bridge: PartSpec = {
      shape: 'tube',
      path: [
        [-(x - r * 0.96), 0.02, 0.02],
        [0, 0.045, 0.035],
        [x - r * 0.96, 0.02, 0.02],
      ],
      r: t,
      c,
      mat,
      nu: 7,
      nv: 7,
    };
    return { at, parts: [...side(-1), ...side(1), bridge] };
  },
});
