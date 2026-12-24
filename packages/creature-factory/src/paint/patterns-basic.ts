import { lerp, randomFrom, range, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import { css, shade } from './color.ts';
import { definePaint } from './pen.ts';

const alpha = arg.number(1, 'opacity 0..1');
const tint = arg.color('b', 'colour');

export const grad = definePaint({
  about: 'soft fade from one height to another',
  args: {
    from: arg.color('a', 'colour at v[0]'),
    to: arg.maybe.color('colour at v[1]; the same colour when left out'),
    v: arg.numbers([0, 1], 'heights of the fade'),
    a0: arg.number(1, 'opacity at the start'),
    a1: arg.number(1, 'opacity at the end'),
  },
  example: { p: 'grad', from: 'a', to: 'b', v: [0.1, 0.9] },
  draw(pen, { from, to, v: [v0, v1], a0, a1 }) {
    const fade = pen.ctx.createLinearGradient(0, pen.y(v0), 0, pen.y(v1));
    fade.addColorStop(0, css(pen.color(from), a0));
    fade.addColorStop(1, css(pen.color(to ?? from), a1));
    pen.ctx.fillStyle = fade;
    const top = Math.min(pen.y(v0), pen.y(v1));
    pen.ctx.fillRect(-6, top - 1, pen.w + 12, Math.abs(pen.y(v0) - pen.y(v1)) + 2);
  },
});

export const bands = definePaint({
  about: 'rings around the part, straight or wavy',
  args: {
    c: tint,
    at: arg.points([[0.4, 0.6]], 'list of [from, to] heights'),
    wave: arg.numbers([0, 0], '[number of waves, height of a wave]'),
    a: alpha,
  },
  example: {
    p: 'bands',
    c: 'b',
    at: [
      [0.2, 0.32],
      [0.5, 0.62],
    ],
    wave: [6, 0.02],
  },
  draw(pen, { c, at, wave: [n, height], a }) {
    pen.fill(c, a);
    for (const [v0, v1] of at) {
      const edge = (v: number, t: number) => [t * (pen.w + 12) - 6, pen.y(v + height * Math.sin(t * TAU * n))];
      const lower = range(81).map((i) => edge(v0, i / 80));
      const upper = range(81).map((i) => edge(v1, 1 - i / 80));
      pen.polygon([...lower, ...upper]);
      pen.ctx.fill();
    }
  },
});

export const stripes = definePaint({
  about: 'stripes that run along the part',
  args: {
    c: tint,
    n: arg.number(8, 'number of stripes'),
    w: arg.number(0.5, 'share of the width that is painted'),
    slant: arg.number(0, 'turns around the part over its length (candy cane)'),
    shift: arg.number(0, 'moves all stripes by a share of one step'),
    a: alpha,
  },
  example: { p: 'stripes', c: 'b', n: 10, slant: 0.3 },
  draw(pen, { c, n, w, slant, shift, a }) {
    pen.fill(c, a);
    const step = pen.w / n;
    const lean = slant * pen.w;
    for (let i = -n * 2; i < n * 3; i++) {
      const x = (i + shift) * step;
      pen.polygon([
        [x, pen.h + 6],
        [x + step * w, pen.h + 6],
        [x + step * w + lean, -6],
        [x + lean, -6],
      ]);
      pen.ctx.fill();
    }
  },
});

export const spots = definePaint({
  about: 'irregular patches like on a cow; give places, or a number to scatter',
  args: {
    c: tint,
    at: arg.maybe.points('list of [u, v, radius, squash]'),
    n: arg.number(6, 'number of scattered spots when "at" is missing'),
    r: arg.numbers([0.05, 0.12], '[smallest, largest] radius of scattered spots'),
    v: arg.numbers([0.1, 0.9], 'heights between which spots are scattered'),
    wob: arg.number(0.3, 'how uneven the edge is, 0 = round'),
    seed: arg.number(5, 'another number gives another scatter'),
    a: alpha,
  },
  example: {
    p: 'spots',
    c: 'b',
    at: [
      [0.3, 0.6, 0.16],
      [0.75, 0.35, 0.1],
    ],
  },
  draw(pen, { c, at, n, r, v, wob, seed, a }) {
    pen.fill(c, a);
    const random = randomFrom(seed);
    const places =
      at ??
      range(n).map((i) => [(i + random() * 0.7) / n, lerp(v[0], v[1], random()), lerp(r[0], r[1], random()), 1]);
    places.forEach(([u, height, radius, squash], i) => {
      pen.blob(u, height, radius, wob, seed * 31 + i, squash ?? 1);
    });
  },
});

export const dots = definePaint({
  about: 'regular grid of dots or small shapes',
  args: {
    c: tint,
    nu: arg.number(10, 'dots around'),
    nv: arg.number(5, 'rows'),
    r: arg.number(0.03, 'radius of a dot'),
    shape: arg.maybe.text('outline instead of a dot: star, heart, flower, spark, drop...'),
    v: arg.numbers([0, 1], 'heights that are covered'),
    stagger: arg.number(0.5, 'shift of every second row, 0 = straight grid'),
    roll: arg.number(0.3, 'turn of the shapes, left and right in turns'),
    a: alpha,
  },
  example: { p: 'dots', c: 'b', nu: 8, nv: 4, r: 0.05, shape: 'star' },
  draw(pen, { c, nu, nv, r, shape, v, stagger, roll, a }) {
    pen.fill(c, a);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const u = (i + 0.5 + ((j % 2) - 0.5) * stagger) / nu;
        const height = lerp(v[0], v[1], (j + 0.5) / nv);
        if (shape) pen.shape(shape, u, height, r * 2, roll * (i % 2 ? 1 : -1));
        else pen.blob(u, height, r);
      }
    }
  },
});

export const icons = definePaint({
  about: 'single shapes at chosen places',
  args: {
    c: tint,
    shape: arg.choice('star', [], 'any outline: star, heart, leaf, moon, cloud, spark, drop...'),
    at: arg.points([[0.5, 0.5, 0.2]], 'list of [u, v, size, roll in degrees]'),
    petals: arg.maybe.number('for flowers'),
    points: arg.maybe.number('for stars'),
    a: alpha,
  },
  example: { p: 'icons', c: 'b', shape: 'heart', at: [[0.5, 0.5, 0.3, 10]] },
  draw(pen, { c, shape, at, petals, points, a }) {
    pen.fill(c, a);
    const options = { ...(petals ? { petals } : {}), ...(points ? { points } : {}) };
    for (const [u, v, size, roll = 0] of at) pen.shape(shape, u, v, size, (roll * Math.PI) / 180, options);
  },
});

export const gingham = definePaint({
  about: 'woven picnic checks',
  args: {
    c: tint,
    nu: arg.number(14, 'checks around'),
    nv: arg.number(7, 'checks along'),
    line: arg.maybe.color('thin extra line, for tartan'),
    a: arg.number(0.5, 'opacity of one thread direction'),
    lineA: arg.number(0.8, 'opacity of the thin line'),
  },
  example: { p: 'gingham', c: 'b', nu: 12, nv: 6 },
  draw(pen, { c, nu, nv, line, a, lineA }) {
    const { ctx, w, h } = pen;
    const across = w / nu;
    const along = h / nv;
    pen.fill(c, a);
    for (let i = 0; i < nu; i++) ctx.fillRect(i * across, -6, across / 2, h + 12);
    for (let j = 0; j < nv; j++) ctx.fillRect(-6, j * along, w + 12, along / 2);
    if (!line) return;
    pen.fill(line, lineA);
    for (let i = 0; i < nu; i++) ctx.fillRect((i + 0.73) * across, -6, across * 0.05, h + 12);
    for (let j = 0; j < nv; j++) ctx.fillRect(-6, (j + 0.73) * along, w + 12, along * 0.05);
  },
});

export const oval = definePaint({
  about: 'one ellipse: belly, heel, patch, muzzle; with soft edge, stitched seam or corduroy lines',
  args: {
    c: tint,
    at: arg.numbers([0.5, 0.4], '[u, v] of the middle'),
    r: arg.numbers([0.16, 0.25], '[share of the way around, share of the length]'),
    roll: arg.number(0, 'degrees'),
    blur: arg.maybe.number('soft edge, 0.01 to 0.05'),
    seam: arg.maybe.color('dashed stitches around it'),
    lines: arg.number(0, 'number of corduroy lines'),
    lineC: arg.maybe.color('colour of the lines'),
    a: alpha,
  },
  example: { p: 'oval', c: 'b', at: [0.5, 0.4], r: [0.16, 0.28], seam: 'a-30' },
  draw(pen, { c, at, r, roll, blur, seam, lines, lineC, a }) {
    const { ctx, w, h } = pen;
    const [rx, ry] = [r[0] * w, r[1] * h];
    const y = pen.y(at[1]);
    pen.wrap(at[0], r[0], (x) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (roll * Math.PI) / 180, 0, TAU);
      pen.fill(c, a);
      ctx.save();
      if (blur) ctx.filter = `blur(${blur * w}px)`;
      ctx.fill();
      ctx.restore();
      if (lines) {
        ctx.save();
        ctx.clip();
        pen.stroke(lineC ?? c, w * 0.004);
        for (let i = 0; i < lines; i++) {
          const k = ((i + 0.5) / lines) * 2 - 1;
          ctx.beginPath();
          ctx.moveTo(x + k * rx * 0.72, y + ry * 1.1);
          ctx.quadraticCurveTo(x + k * rx * 0.98, y, x + k * rx * 0.86, y - ry * 0.62);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (seam) {
        pen.stroke(seam, w * 0.006);
        ctx.setLineDash([w * 0.014, w * 0.011]);
        ctx.beginPath();
        ctx.ellipse(x, y, rx * 1.08, ry * 1.08, (roll * Math.PI) / 180, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  },
});

export const spray = definePaint({
  about: 'soft airbrushed cloud of colour: rosy ears, a warm belly, soot',
  args: {
    c: tint,
    at: arg.numbers([0.5, 0.5], '[u, v]'),
    r: arg.number(0.2, 'radius in units'),
    squash: arg.number(1, 'height compared to the width'),
    a: arg.number(0.7, 'opacity in the middle'),
  },
  example: { p: 'spray', c: 'b', at: [0.5, 0.2], r: 0.35, a: 0.8 },
  draw(pen, { c, at, r, squash, a }) {
    const { ctx, kx, ky } = pen;
    const colour = pen.color(c);
    pen.wrap(at[0], (r * kx) / pen.w, (x) => {
      ctx.save();
      ctx.translate(x, pen.y(at[1]));
      ctx.scale(kx * r, ky * r * squash);
      const cloud = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      cloud.addColorStop(0, css(colour, a));
      cloud.addColorStop(0.5, css(colour, a * 0.55));
      cloud.addColorStop(1, css(colour, 0));
      ctx.fillStyle = cloud;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    });
  },
});

export const speckle = definePaint({
  about: 'fine speckles: stone, sesame, freckles, stars, crumbs',
  args: {
    c: tint,
    cs: arg.maybe.colors('several colours in turns instead of c'),
    n: arg.number(80, 'how many'),
    r: arg.numbers([0.004, 0.012], '[smallest, largest] radius'),
    v: arg.numbers([0, 1], 'heights that are covered'),
    seed: arg.number(4, 'another number gives another scatter'),
    a: arg.number(0.7, 'opacity'),
  },
  example: { p: 'speckle', cs: ['b', 'a-30'], n: 120, r: [0.006, 0.018] },
  draw(pen, { c, cs, n, r, v, seed, a }) {
    const random = randomFrom(seed);
    const palette = cs ?? [c];
    for (let i = 0; i < n; i++) {
      pen.fill(palette[i % palette.length], a);
      const radius = lerp(r[0], r[1], random());
      const y = pen.y(lerp(v[0], v[1], random()));
      pen.ctx.beginPath();
      pen.ctx.ellipse(
        random() * pen.w,
        y,
        radius * pen.kx,
        radius * pen.ky * (0.6 + random() * 0.5),
        random() * 3,
        0,
        TAU,
      );
      pen.ctx.fill();
    }
  },
});

export const quilt = definePaint({
  about: 'patchwork of squares with prints and stitched seams',
  args: {
    cs: arg.colors(['a', 'b'], 'colours of the squares'),
    nu: arg.number(8, 'squares around'),
    nv: arg.number(4, 'rows'),
    icons: arg.texts(['star', 'heart'], 'two outlines printed on some squares'),
    seam: arg.maybe.color('dashed stitches between the squares'),
    seed: arg.number(2, 'another number gives other prints'),
  },
  example: { p: 'quilt', cs: ['a', 'b', 'c'], nu: 8, nv: 4, seam: '#ffffff' },
  draw(pen, { cs, nu, nv, icons: prints, seam, seed }) {
    const { ctx, w, h } = pen;
    const across = w / nu;
    const along = h / nv;
    const random = randomFrom(seed);
    const world = Math.min(across / pen.kx, along / pen.ky);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const c = pen.color(cs[(i * 2 + j * 3 + ((i * j) % 2)) % cs.length]);
        pen.fill(c);
        ctx.fillRect(i * across - 1, j * along - 1, across + 2, along + 2);
        const kind = Math.floor(random() * 5);
        pen.fill(shade(c, 0.34), 0.85);
        const u = (i + 0.5) / nu;
        const v = 1 - (j + 0.5) / nv;
        if (kind === 0) pen.shape(prints[0], u, v, world * 0.5, 0.2);
        else if (kind === 1) {
          for (let k = 0; k < 9; k++) {
            const dx = ((k % 3) - 1) * 0.27;
            const dy = (Math.floor(k / 3) - 1) * 0.27;
            pen.blob(u + dx / nu, v + dy / nv, world * 0.055);
          }
        } else if (kind === 2) {
          for (let k = 0; k < 4; k++) {
            ctx.fillRect(i * across, (j + (k + 0.3) / 4) * along, across, along * 0.08);
          }
        } else if (kind === 3) pen.shape(prints[1] ?? prints[0], u, v, world * 0.46, -0.15);
      }
    }
    if (!seam) return;
    pen.stroke(seam, Math.max(1.6, w * 0.004), 0.9);
    ctx.setLineDash([w * 0.012, w * 0.009]);
    for (let i = 0; i <= nu; i++) {
      for (const o of [-0.045, 0.045]) pen.line((i + o) * across, 0, (i + o) * across, h);
    }
    for (let j = 0; j <= nv; j++) {
      for (const o of [-0.05, 0.05]) pen.line(0, (j + o) * along, w, (j + o) * along);
    }
    ctx.setLineDash([]);
  },
});
