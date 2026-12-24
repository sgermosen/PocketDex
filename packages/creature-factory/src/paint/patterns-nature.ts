import { lerp, randomFrom, range, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import { definePaint, type Pen } from './pen.ts';

const tint = arg.color('b', 'colour');

export const veins = definePaint({
  about: 'midrib and side veins of a leaf or an insect wing, for flat parts',
  args: {
    c: tint,
    n: arg.number(4, 'pairs of side veins'),
    w: arg.number(0.02, 'thickness'),
    root: arg.number(0.02, 'where the midrib starts'),
    dash: arg.flag(false, 'stitched instead of painted'),
    a: arg.number(0.9, 'opacity'),
  },
  example: { p: 'veins', c: 'b', n: 4 },
  draw(pen, { c, n, w: width, root, dash, a }) {
    const { ctx, w } = pen;
    pen.stroke(c, width * w * 1.5, a);
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash([w * 0.035, w * 0.03]);
    pen.line(w * 0.5, pen.y(root), w * 0.5, pen.y(0.93));
    ctx.lineWidth *= 0.7;
    for (let i = 0; i < n; i++) {
      const v = lerp(0.14, 0.72, i / Math.max(1, n - 1));
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5, pen.y(v));
        ctx.quadraticCurveTo(w * (0.5 + side * 0.22), pen.y(v + 0.06), w * (0.5 + side * 0.4), pen.y(v + 0.22));
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  },
});

export const vein = definePaint({
  about: 'a line that wanders once around the part: pebbles, marble, cracks, kintsugi gold',
  args: {
    c: tint,
    v: arg.number(0.5, 'height'),
    w: arg.number(0.03, 'thickness'),
    amp: arg.number(0.05, 'how far it wanders up and down'),
    slope: arg.number(0, 'tilt of the ring'),
    seed: arg.number(8, 'another number gives another line'),
    a: arg.number(0.9, 'opacity'),
  },
  example: { p: 'vein', c: 'b', v: 0.5 },
  draw(pen, { c, v, w: width, amp, slope, seed, a }) {
    const random = randomFrom(seed);
    const [p1, p2] = [random() * TAU, random() * TAU];
    const height = (t: number) =>
      pen.y(v + amp * (Math.sin(t * TAU + p1) + 0.4 * Math.sin(t * TAU * 3 + p2)) + slope * Math.sin(t * TAU));
    pen.ctx.lineCap = 'round';
    for (let i = -2; i < 92; i++) {
      const t = i / 90;
      pen.stroke(c, width * pen.ky * (0.75 + 0.35 * Math.sin(t * TAU * 5 + p1)), a);
      pen.line(t * pen.w - 1, height(t), (t + 1 / 90) * pen.w + 1, height(t + 1 / 90));
    }
  },
});

/** Tapered stroke of fur, long axis up before it is tilted. */
function dash(pen: Pen, u: number, v: number, length: number, width: number, tilt: number): void {
  const { ctx } = pen;
  pen.wrap(u, 0.1, (x) => {
    ctx.save();
    ctx.translate(x, pen.y(v));
    ctx.scale(pen.kx, pen.ky);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(0, -length / 2);
    ctx.bezierCurveTo(width, -length / 2, width * 0.8, length * 0.1, 0, length / 2);
    ctx.bezierCurveTo(-width * 0.8, length * 0.1, -width, -length / 2, 0, -length / 2);
    ctx.fill();
    ctx.restore();
  });
}

export const tabby = definePaint({
  about: 'cat markings: strokes on the forehead, the cheeks and around the back',
  args: {
    c: tint,
    size: arg.number(1, 'scale of the strokes'),
    v: arg.number(0.8, 'height of the forehead'),
    a: arg.number(1, 'opacity'),
  },
  example: { p: 'tabby', c: 'b' },
  draw(pen, { c, size, v, a }) {
    pen.fill(c, a);
    dash(pen, 0.5, v + 0.02, 0.24 * size, 0.05 * size, 0);
    for (const side of [-1, 1]) {
      dash(pen, 0.5 + side * 0.05, v + 0.02, 0.18 * size, 0.042 * size, side * 0.12);
      dash(pen, 0.5 + side * 0.235, 0.42, 0.16 * size, 0.036 * size, side * 1.4);
      dash(pen, 0.5 + side * 0.24, 0.3, 0.13 * size, 0.032 * size, side * 1.7);
      for (const height of [0.68, 0.52, 0.36]) {
        dash(pen, 0.5 + side * 0.4, height, 0.3 * size, 0.045 * size, side * 1.45);
      }
    }
  },
});

export const fur = definePaint({
  about: 'short strokes of a second colour, combed downwards: hedgehogs, thatch, straw, feathers',
  args: {
    c: tint,
    cs: arg.maybe.colors('several colours in turns instead of c'),
    n: arg.number(90, 'number of strokes'),
    len: arg.number(0.14, 'length of a stroke'),
    w: arg.number(0.022, 'thickness of a stroke'),
    v: arg.numbers([0, 1], 'heights that are covered'),
    seed: arg.number(3, 'another number gives another coat'),
    a: arg.number(0.7, 'opacity'),
  },
  example: { p: 'fur', c: 'b', n: 90 },
  draw(pen, { c, cs, n, len, w, v, seed, a }) {
    const random = randomFrom(seed);
    const palette = cs ?? [c];
    for (const i of range(n)) {
      pen.fill(palette[i % palette.length], a);
      const u = (i * 0.618034 + random() * 0.05) % 1;
      dash(
        pen,
        u,
        lerp(v[1], v[0], (i + random()) / n),
        len * (0.7 + random() * 0.6),
        w,
        Math.PI + (random() - 0.5) * 0.7,
      );
    }
  },
});
