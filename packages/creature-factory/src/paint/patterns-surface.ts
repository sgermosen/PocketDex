import { lerp, randomFrom, range, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import { css, shade } from './color.ts';
import { definePaint } from './pen.ts';

/** Tiles, bricks, boards, waves, rays: what things are made of. */
const alpha = arg.number(1, 'opacity 0..1');
const tint = arg.color('b', 'colour');
const heights = arg.numbers([0, 1], 'heights that are covered');

export const scales = definePaint({
  about: 'overlapping round tiles: fish, dragon, roof, feathers, artichoke',
  args: {
    c: arg.color('a-14', 'colour of the shaded edges'),
    cs: arg.maybe.colors('colours of the tiles in turns; the part shows through when left out'),
    nu: arg.number(12, 'tiles around'),
    nv: arg.number(7, 'rows'),
    v: heights,
    w: arg.number(0.13, 'thickness of the edge compared to a tile'),
    turn: arg.flag(false, 'rows run along the part, for slanted roofs'),
    a: alpha,
  },
  example: { p: 'scales', c: 'a-16', nu: 12, nv: 7 },
  draw(pen, { c, cs, nu, nv, v, w: edge, turn, a }) {
    const { ctx } = pen;
    ctx.save();
    if (turn) ctx.transform(0, pen.h / pen.w, pen.w / pen.h, 0, 0, 0);
    const across = pen.w / nu;
    const [top, bottom] = turn ? [0, pen.h] : [pen.y(v[1]), pen.y(v[0])];
    const along = (bottom - top) / nv;
    ctx.beginPath();
    ctx.rect(-6, top - 1, pen.w + 12, bottom - top + 2);
    ctx.clip();
    // from the lowest row up, so that every row lies on the one below it
    for (let j = nv; j >= -1; j--) {
      for (let i = -1; i <= nu; i++) {
        const x = (i + (j % 2 ? 0.5 : 0) + 0.5) * across;
        const y = top + j * along;
        ctx.beginPath();
        ctx.ellipse(x, y, across * 0.5, along * 1.12, 0, 0, Math.PI);
        ctx.closePath();
        if (cs) {
          pen.fill(cs[(i + nu + j * 2 + 4) % cs.length], a);
          ctx.fill();
        }
        pen.stroke(c, Math.min(across, along) * edge, a);
        ctx.beginPath();
        ctx.ellipse(x, y, across * (0.5 - edge * 0.3), along * 1.06, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
    }
    ctx.restore();
  },
});

export const bricks = definePaint({
  about: 'brick wall, stone blocks, chocolate, paving',
  args: {
    c: arg.color('a-24', 'colour of the joints'),
    nu: arg.number(12, 'bricks around'),
    nv: arg.number(8, 'rows'),
    v: heights,
    w: arg.number(0.09, 'thickness of the joints compared to a brick'),
    vary: arg.number(0.1, 'how different the bricks are'),
    stagger: arg.number(0.5, 'shift of every second row, 0 = tiles'),
    seed: arg.number(3, 'another number gives other shades'),
  },
  example: { p: 'bricks', c: 'a-24', nu: 10, nv: 8 },
  draw(pen, { c, nu, nv, v, w: joint, vary, stagger, seed }) {
    const { ctx } = pen;
    const random = randomFrom(seed);
    const across = pen.w / nu;
    const along = (pen.y(v[0]) - pen.y(v[1])) / nv;
    const gap = Math.min(across, along) * joint;
    pen.stroke(c, gap);
    ctx.lineJoin = 'round';
    for (let j = 0; j < nv; j++) {
      const shades = range(nu).map(() => random() - 0.5);
      for (let i = -1; i <= nu; i++) {
        const x = (i + (j % 2) * stagger) * across;
        const y = pen.y(v[1]) + j * along;
        const lighter = shades[(i + nu) % nu] * vary * 2;
        ctx.fillStyle = lighter > 0 ? `rgba(255,255,255,${lighter})` : `rgba(40,20,30,${-lighter})`;
        ctx.beginPath();
        ctx.roundRect(x, y, across, along, gap * 1.6);
        ctx.fill();
        ctx.stroke();
      }
    }
  },
});

export const planks = definePaint({
  about: 'wooden boards with fine grain and nails: crates, doors, fences, barrels, ships',
  args: {
    c: arg.color('a-26', 'colour of the gaps and the grain'),
    n: arg.number(8, 'boards'),
    lying: arg.flag(false, 'boards lie across instead of standing'),
    nails: arg.maybe.color('colour of the nails'),
    seed: arg.number(2, 'another number gives another grain'),
    a: alpha,
  },
  example: { p: 'planks', c: 'a-26', n: 8, nails: '#c9ced6' },
  draw(pen, { c, n, lying, nails, seed, a }) {
    const { ctx, w, h } = pen;
    const random = randomFrom(seed);
    const [long, wide] = lying ? [w, h] : [h, w];
    const step = wide / n;
    const spot = (s: number, t: number): [number, number] => (lying ? [t, s] : [s, t]);
    const line = (s0: number, t0: number, s1: number, t1: number) => pen.line(...spot(s0, t0), ...spot(s1, t1));
    for (let i = 0; i <= n; i++) {
      pen.stroke(c, step * 0.075, a);
      line(i * step, -4, i * step, long + 4);
      pen.stroke(c, step * 0.022, a * 0.4);
      for (let k = 0; k < 2; k++) {
        const s = (i + 0.22 + random() * 0.56) * step;
        const from = random() * long * 0.7;
        line(s, from, s + step * 0.03, from + long * (0.14 + random() * 0.24));
      }
      if (!nails) continue;
      pen.fill(nails, a);
      for (const t of [0.09, 0.91]) {
        const [x, y] = spot((i + 0.5) * step, t * long);
        ctx.beginPath();
        ctx.arc(x, y, step * 0.075, 0, TAU);
        ctx.fill();
      }
    }
  },
});

export const drips = definePaint({
  about: 'paint, icing or honey that runs down from the top',
  args: {
    c: tint,
    v: arg.number(0.72, 'height of the edge'),
    len: arg.number(0.2, 'length of the longest drip'),
    n: arg.number(9, 'drips around'),
    seed: arg.number(1, 'another number gives other drips'),
    a: alpha,
  },
  example: { p: 'drips', c: 'b', v: 0.74, n: 9 },
  draw(pen, { c, v, len, n, seed, a }) {
    const random = randomFrom(seed);
    const lengths = range(n).map(() => 0.2 + random() * 0.8);
    const widths = range(n).map(() => 0.26 + random() * 0.12);
    const outline: number[][] = [[-8, -8]];
    const total = 40 * n;
    for (let k = 0; k <= total; k++) {
      const x = (k / total) * n;
      const i = Math.floor(x) % n;
      const d = Math.abs(x - Math.floor(x) - 0.5) / widths[i];
      const run = d < 1 ? lengths[i] * Math.sqrt(Math.cos((d * Math.PI) / 2)) : 0;
      const sag = d > 1 ? 0.05 * Math.cos((d - 1) * 2) : 0;
      outline.push([(k / total) * pen.w, pen.y(v + sag * len - run * len)]);
    }
    outline.push([pen.w + 8, -8]);
    pen.fill(c, a);
    pen.polygon(outline);
    pen.ctx.fill();
  },
});

export const waves = definePaint({
  about: 'fine wavy lines: water, sand, fingerprints, bacon, hair',
  args: {
    c: tint,
    n: arg.number(5, 'lines'),
    w: arg.number(0.02, 'thickness'),
    count: arg.number(6, 'waves around'),
    amp: arg.number(0.025, 'height of a wave'),
    v: heights,
    a: arg.number(0.9, 'opacity'),
  },
  example: { p: 'waves', c: 'b', n: 5 },
  draw(pen, { c, n, w: width, count, amp, v, a }) {
    pen.stroke(c, width * pen.ky, a);
    pen.ctx.lineJoin = 'round';
    for (let j = 0; j < n; j++) {
      const base = lerp(v[0], v[1], (j + 0.5) / n);
      pen.ctx.beginPath();
      for (let k = -2; k <= 122; k++) {
        const t = k / 120;
        const y = pen.y(base) - amp * pen.ky * Math.sin(t * TAU * count + (j % 2) * Math.PI);
        if (k === -2) pen.ctx.moveTo(t * pen.w, y);
        else pen.ctx.lineTo(t * pen.w, y);
      }
      pen.ctx.stroke();
    }
  },
});

export const rays = definePaint({
  about: 'rays from one point: sunburst, shell, citrus slice, umbrella from above; for flat parts and caps',
  args: {
    c: tint,
    n: arg.number(12, 'rays'),
    at: arg.numbers([0.5, 0.5], '[u, v] of the point'),
    from: arg.number(0, 'first direction in degrees, 0 = right, 90 = up'),
    to: arg.number(360, 'last direction'),
    w: arg.number(0.4, 'share of the width that is painted'),
    r: arg.numbers([0, 3], '[start, end] in units'),
    a: arg.number(0.9, 'opacity'),
  },
  example: { p: 'rays', c: 'b', n: 12 },
  draw(pen, { c, n, at, from, to, w: share, r: [r0, r1], a }) {
    const { kx, ky } = pen;
    const [x, y] = [pen.x(at[0]), pen.y(at[1])];
    pen.fill(c, a);
    const step = (to - from) / n;
    const point = (degrees: number, r: number) => {
      const t = (degrees * Math.PI) / 180;
      return [x + Math.cos(t) * r * kx, y - Math.sin(t) * r * ky];
    };
    for (let i = 0; i < n; i++) {
      const middle = from + (i + 0.5) * step;
      const half = (step * share) / 2;
      pen.polygon([
        point(middle - half, r0),
        point(middle - half, r1),
        point(middle + half, r1),
        point(middle + half, r0),
      ]);
      pen.ctx.fill();
    }
  },
});

export const rings = definePaint({
  about: 'rings around one point: target, record, tree rings, eye spot of a butterfly; or one long spiral',
  args: {
    c: tint,
    cs: arg.maybe.colors('filled discs from outside to inside instead of lines'),
    n: arg.number(6, 'rings'),
    at: arg.numbers([0.5, 0.5], '[u, v] of the middle'),
    r: arg.maybe.number('radius of the largest ring in units; fills the part when left out'),
    w: arg.number(0.3, 'thickness of a line compared to the distance'),
    spiral: arg.flag(false, 'one spiral line'),
    squash: arg.number(1, 'height compared to the width'),
    a: alpha,
  },
  example: { p: 'rings', c: 'b', n: 5 },
  draw(pen, { c, cs, n, at, r, w: thick, spiral, squash, a }) {
    const { ctx, kx, ky } = pen;
    const R = r ?? (Math.min(pen.w / kx, pen.h / ky) / 2) * 0.94;
    const count = cs?.length ?? n;
    pen.wrap(at[0], (R * kx) / pen.w, (x) => {
      ctx.save();
      ctx.translate(x, pen.y(at[1]));
      ctx.scale(kx, ky * squash);
      if (cs) {
        cs.forEach((ink, i) => {
          pen.fill(ink, a);
          ctx.beginPath();
          ctx.arc(0, 0, R * (1 - i / count), 0, TAU);
          ctx.fill();
        });
      } else {
        pen.stroke(c, (R / n) * thick, a);
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (spiral) {
          for (let k = 0; k <= n * 40; k++) {
            const t = k / 40;
            const radius = (R * t) / n;
            ctx.lineTo(Math.cos(t * TAU) * radius, Math.sin(t * TAU) * radius);
          }
          ctx.stroke();
        } else {
          for (let i = 1; i <= n; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, (R * i) / n - (R / n) * thick * 0.5, 0, TAU);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    });
  },
});

export const windows = definePaint({
  about: 'rows of small windows: houses, castles, buses, ships, rockets',
  args: {
    c: arg.color('#ffd45c', 'colour of the light'),
    dark: arg.maybe.color('colour of the windows without light'),
    frame: arg.maybe.color('colour of the frames'),
    shape: arg.choice('arch', [], 'outline: arch, circle, rect'),
    nu: arg.number(8, 'windows around'),
    nv: arg.number(2, 'rows'),
    v: arg.numbers([0.2, 0.9], 'heights between which the rows lie'),
    size: arg.number(0.12, 'size of a window'),
    seed: arg.number(2, 'another number lights other windows'),
  },
  example: { p: 'windows', c: '#ffd45c', dark: '#3d4a6b', frame: '#fff6e6' },
  draw(pen, { c, dark, frame, shape, nu, nv, v, size, seed }) {
    const random = randomFrom(seed);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const [u, height] = [(i + 0.5) / nu, lerp(v[0], v[1], (j + 0.5) / nv)];
        if (frame) {
          pen.fill(frame);
          pen.shape(shape, u, height, size * 1.3);
        }
        const lit = !dark || random() > 0.4;
        pen.fill(lit ? c : (dark ?? c));
        pen.shape(shape, u, height, size);
      }
    }
  },
});

export const cracks = definePaint({
  about: 'branching cracks: old stone, egg shell, ice, or gold in a mended cup',
  args: {
    c: arg.color('a-40', 'colour'),
    at: arg.points([[0.62, 0.8]], 'list of [u, v] where a crack starts'),
    len: arg.number(0.4, 'length'),
    dir: arg.number(-90, 'direction in degrees, -90 = down'),
    w: arg.number(0.014, 'thickness'),
    seed: arg.number(4, 'another number gives other cracks'),
    a: alpha,
  },
  example: { p: 'cracks', c: '#e0a93a', w: 0.02 },
  draw(pen, { c, at, len, dir, w: width, seed, a }) {
    const { ctx, kx, ky } = pen;
    const random = randomFrom(seed);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const branch = (x: number, y: number, angle: number, left: number, thick: number, depth: number): void => {
      if (left <= 0 || depth > 9) return;
      const step = Math.min(left, len * 0.17);
      const turn = angle + (random() - 0.5) * 1.3;
      const [nx, ny] = [x + Math.cos(turn) * step, y - Math.sin(turn) * step];
      pen.stroke(c, thick * ky, a);
      pen.line(x * kx, y * ky, nx * kx, ny * ky);
      if (random() < 0.34) branch(nx, ny, angle + (random() < 0.5 ? 0.9 : -0.9), left * 0.42, thick * 0.66, depth + 3);
      branch(nx, ny, angle, left - step, thick * 0.9, depth + 1);
    };
    for (const [u, v] of at) branch(pen.x(u) / kx, pen.y(v) / ky, (dir * Math.PI) / 180, len, width, 0);
  },
});

export const stars = definePaint({
  about: 'night sky: many small dots, some bigger ones and a few four-pointed sparks',
  args: {
    c: arg.color('#fff3c4', 'colour'),
    n: arg.number(60, 'how many'),
    size: arg.number(1, 'scale'),
    haze: arg.maybe.color('soft clouds of light between them'),
    v: heights,
    seed: arg.number(6, 'another number gives another sky'),
  },
  example: { p: 'stars', haze: 'b', n: 70 },
  draw(pen, { c, n, size, haze, v, seed }) {
    const random = randomFrom(seed);
    const { ctx, kx, ky } = pen;
    if (haze) {
      for (let i = 0; i < 7; i++) {
        const [u, height, r] = [(i + random()) / 7, lerp(v[0], v[1], random()), 0.16 + random() * 0.2];
        pen.wrap(u, (r * kx) / pen.w, (x) => {
          ctx.save();
          ctx.translate(x, pen.y(height));
          ctx.scale(kx * r, ky * r * 0.6);
          const cloud = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          cloud.addColorStop(0, css(pen.color(haze), 0.5));
          cloud.addColorStop(1, css(pen.color(haze), 0));
          ctx.fillStyle = cloud;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        });
      }
    }
    for (let i = 0; i < n; i++) {
      const [u, height] = [(i * 0.618034 + random() * 0.1) % 1, lerp(v[0], v[1], random())];
      if (i % 9 === 0) {
        pen.fill(c);
        pen.shape('spark', u, height, (0.07 + random() * 0.05) * size);
      } else {
        pen.fill(c, 0.55 + random() * 0.45);
        pen.blob(u, height, (0.005 + random() ** 3 * 0.011) * size);
      }
    }
  },
});

export const layers = definePaint({
  about: 'several colours on top of each other without gaps: rainbow, cake, sand art, pencil',
  args: {
    cs: arg.colors(['a', 'b'], 'colours from bottom to top'),
    v: heights,
    wave: arg.numbers([0, 0], '[number of waves, height of a wave]'),
    at: arg.maybe.numbers('own borders between the colours, 0..1'),
  },
  example: { p: 'layers', cs: ['#f0605a', '#f7a541', '#f7dc5a', '#6cc17a', '#5a9fe0'] },
  draw(pen, { cs, v, wave: [n, height], at }) {
    const border = (i: number) =>
      i <= 0 ? v[0] : i >= cs.length ? v[1] : (at?.[i - 1] ?? lerp(v[0], v[1], i / cs.length));
    const edge = (i: number, t: number) => {
      const inside = i > 0 && i < cs.length ? height : 0;
      return [t * (pen.w + 12) - 6, pen.y(border(i) + inside * Math.sin(t * TAU * n + i * 1.7))];
    };
    cs.forEach((c, i) => {
      pen.fill(c);
      const lower = range(81).map((k) => edge(i, k / 80));
      const upper = range(81).map((k) => edge(i + 1, 1 - k / 80));
      pen.polygon([...lower.map(([x, y]) => [x, y + 1]), ...upper]);
      pen.ctx.fill();
    });
  },
});

export const splat = definePaint({
  about: 'splashes of paint, mud or jam with small drops around',
  args: {
    c: tint,
    cs: arg.maybe.colors('several colours in turns instead of c'),
    at: arg.points([[0.4, 0.6, 0.12]], 'list of [u, v, radius]'),
    seed: arg.number(3, 'another number gives other splashes'),
    a: alpha,
  },
  example: {
    p: 'splat',
    cs: ['b', '#6cc5f0'],
    at: [
      [0.42, 0.62, 0.12],
      [0.6, 0.35, 0.09],
    ],
  },
  draw(pen, { c, cs, at, seed, a }) {
    const random = randomFrom(seed);
    at.forEach(([u, v, radius = 0.1], i) => {
      pen.fill(cs?.[i % cs.length] ?? c, a);
      const arms = range(11).map(() => 0.72 + random() * 0.6);
      pen.wrap(u, (radius * 2 * pen.kx) / pen.w, (x) => {
        const points = range(88).map((k) => {
          const t = (k / 88) * 11;
          const s = Math.cos((t - Math.floor(t) - 0.5) * Math.PI) ** 1.4;
          const reach = radius * (0.6 + 0.46 * s * arms[Math.floor(t) % 11]);
          return [x + Math.cos((k / 88) * TAU) * reach * pen.kx, pen.y(v) + Math.sin((k / 88) * TAU) * reach * pen.ky];
        });
        pen.polygon(points);
        pen.ctx.fill();
      });
      for (let k = 0; k < 6; k++) {
        const angle = random() * TAU;
        const far = radius * (1.2 + random() * 0.6);
        pen.blob(
          u + (Math.cos(angle) * far * pen.kx) / pen.w,
          v + (Math.sin(angle) * far * pen.ky) / pen.h,
          radius * (0.07 + random() * 0.12),
        );
      }
    });
  },
});

export const keys = definePaint({
  about: 'piano keys',
  args: {
    n: arg.number(14, 'white keys'),
    v: arg.numbers([0.3, 0.6], 'heights that are covered'),
    c: arg.color('#fffaf0', 'colour of the white keys'),
    dark: arg.color('#3a3140', 'colour of the black keys'),
  },
  example: { p: 'keys', n: 14 },
  draw(pen, { n, v: [low, high], c, dark }) {
    const { ctx } = pen;
    const step = pen.w / n;
    const [top, bottom] = [pen.y(high), pen.y(low)];
    pen.fill(c);
    ctx.fillRect(-6, top, pen.w + 12, bottom - top);
    pen.stroke(shade(pen.color(dark), 0.2), step * 0.06);
    for (let i = 0; i <= n; i++) pen.line(i * step, top, i * step, bottom);
    pen.fill(dark);
    for (let i = 0; i < n; i++) {
      if (i % 7 === 2 || i % 7 === 6) continue;
      ctx.beginPath();
      ctx.roundRect((i + 0.7) * step, top, step * 0.6, (bottom - top) * 0.6, [0, 0, step * 0.12, step * 0.12]);
      ctx.fill();
    }
  },
});
