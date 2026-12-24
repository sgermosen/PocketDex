import { lerp, randomFrom, range, TAU } from '../geometry/math.ts';
import { outline } from '../geometry/outlines.ts';
import * as arg from '../look/arguments.ts';
import { css, shade } from './color.ts';
import { definePaint, Pen } from './pen.ts';

const tint = arg.color('b', 'colour');

export const scribble = definePaint({
  about: 'a child has coloured it in with wax crayon',
  args: {
    c: tint,
    n: arg.number(14, 'number of zigzag strokes'),
    w: arg.number(0.05, 'thickness of the crayon'),
    tilt: arg.number(0.1, 'slope of the strokes'),
    passes: arg.number(2, 'layers of crayon'),
    margin: arg.number(0.06, 'uncoloured border'),
    paper: arg.color('a', 'paper that shows through the gaps'),
    seed: arg.number(9, 'another number gives another scribble'),
    a: arg.number(0.92, 'opacity'),
  },
  example: { p: 'scribble', c: 'b', n: 12, w: 0.07 },
  draw(pen, { c, n, w: width, tilt, passes, margin, paper, seed, a }) {
    const { ctx, w, h } = pen;
    const random = randomFrom(seed);
    const thick = width * pen.ky;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let pass = 0; pass < passes; pass++) {
      pen.stroke(shade(pen.color(c), pass ? 0.12 : 0), thick * (pass ? 0.7 : 1), a);
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const y = lerp(-0.02, 1.02, i / n) * h + (random() - 0.5) * thick;
        const x = (i % 2 ? margin + random() * 0.05 : 1 - margin - random() * 0.05) * w;
        if (!i) ctx.moveTo(margin * w, y);
        const slope = tilt * h * (i % 2 ? 0.4 : -0.1);
        ctx.quadraticCurveTo(w * (0.5 + (random() - 0.5) * 0.3), y + slope, x, y + h / n / 2);
      }
      ctx.stroke();
    }
    pen.fill(paper, 0.55);
    for (let i = 0; i < 150; i++) {
      ctx.beginPath();
      ctx.ellipse(random() * w, random() * h, thick * (0.05 + random() * 0.16), thick * 0.05, 0.3, 0, TAU);
      ctx.fill();
    }
  },
});

export const wrapper = definePaint({
  about: 'paper sleeve of a crayon: dark rings, pinstripes and an empty oval label',
  args: {
    c: tint,
    v: arg.numbers([0, 1], 'heights that are covered'),
    label: arg.maybe.color('colour of the oval label'),
    at: arg.number(0.5, 'u of the label'),
    ry: arg.number(0.17, 'half height of the label'),
    wide: arg.number(2, 'width of the label compared to its height'),
  },
  example: { p: 'wrapper', c: 'b', label: 'a+60' },
  draw(outer, { c, v: [low, high], label, at, ry: tall, wide }) {
    const { ctx, w } = outer;
    const h = outer.h * (high - low);
    ctx.translate(0, outer.y(high));
    const pen = new Pen(ctx, w, h, w / outer.kx, h / outer.ky, outer.color);
    pen.fill(c);
    for (const v of [0.06, 0.84]) ctx.fillRect(-6, pen.y(v + 0.1), w + 12, 0.1 * h);
    pen.stroke(c, h * 0.024);
    for (const v of [0.215, 0.785]) pen.line(-6, pen.y(v), w + 6, pen.y(v));
    if (!label) return;
    const ry = tall * h;
    const rx = (ry * wide * pen.kx) / pen.ky;
    pen.wrap(at, rx / w, (x) => {
      for (const [ink, inset] of [
        [c, 0],
        [label, h * 0.03],
      ] as const) {
        pen.fill(ink);
        ctx.beginPath();
        ctx.ellipse(x, pen.y(0.5), rx - inset, ry - inset, 0, 0, TAU);
        ctx.fill();
      }
    });
  },
});

export const dial = definePaint({
  about: 'clock face without numerals, for flat parts',
  args: {
    c: tint,
    accent: arg.maybe.color('the four big marks'),
    moon: arg.maybe.color('small moon phase window'),
    bg: arg.color('a', 'colour of the clock face, for the moon'),
  },
  example: { p: 'dial', c: 'b', accent: 'a-40' },
  draw(pen, { c, accent, moon, bg }) {
    const { ctx } = pen;
    ctx.translate(pen.w / 2, pen.h / 2);
    const R = Math.min(pen.w, pen.h) / 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const [x, y] = [Math.sin((i / 60) * TAU) * R, -Math.cos((i / 60) * TAU) * R];
      if (i % 5) {
        pen.fill(c, 0.4);
        ctx.beginPath();
        ctx.arc(x * 0.86, y * 0.86, R * 0.012, 0, TAU);
        ctx.fill();
        continue;
      }
      const big = i % 15 === 0;
      pen.stroke(big ? (accent ?? c) : c, R * (big ? 0.085 : 0.05));
      const inner = big ? 0.68 : 0.76;
      pen.line(x * inner, y * inner, x * 0.85, y * 0.85);
    }
    if (!moon) return;
    for (const [ink, dx, dy, r] of [
      [moon, 0, 0.34, 0.13],
      [bg, 0.055, 0.31, 0.11],
    ] as const) {
      pen.fill(ink);
      ctx.beginPath();
      ctx.arc(R * dx, R * dy, R * r, 0, TAU);
      ctx.fill();
    }
  },
});

export const cassette = definePaint({
  about: 'music cassette: striped label and dark tape window, for flat parts',
  args: {
    c: arg.color('b', 'label'),
    cs: arg.colors(['a', 'b'], 'sunset stripes on the label'),
    window: arg.color('#2b2430', 'tape window and writing lines'),
    shell: arg.maybe.color('trapezoid at the bottom'),
  },
  example: { p: 'cassette', c: 'b', cs: ['a', 'a+30', 'b-20'] },
  draw(pen, { c, cs, window: dark, shell }) {
    const { ctx, w, h } = pen;
    const panel = (x: number, y: number, width: number, height: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(x * w, y * h, width * w, height * h, r * h);
      ctx.fill();
    };
    pen.fill(c);
    panel(0.08, 0.09, 0.84, 0.66, 0.08);
    ctx.save();
    ctx.clip();
    cs.forEach((stripe, i) => {
      pen.fill(stripe);
      ctx.fillRect(0, (0.53 + (i * 0.23) / cs.length) * h, w, (0.24 / cs.length) * h);
    });
    // ruled writing lines, empty on purpose
    pen.stroke(dark, h * 0.014, 0.35);
    for (const y of [0.18, 0.255]) pen.line(0.2 * w, y * h, 0.82 * w, y * h);
    ctx.restore();
    pen.fill(dark);
    panel(0.2, 0.34, 0.6, 0.27, 0.135);
    pen.fill(shade(pen.color(shell ?? dark), -0.2), 0.75);
    pen.polygon(
      [
        [0.26, 0.985],
        [0.3, 0.82],
        [0.7, 0.82],
        [0.74, 0.985],
      ].map(([x, y]) => [x * w, y * h]),
    );
    ctx.fill();
    pen.fill(dark, 0.8);
    for (const x of [0.36, 0.45, 0.55, 0.64]) {
      ctx.beginPath();
      ctx.arc(x * w, 0.905 * h, h * 0.026, 0, TAU);
      ctx.fill();
    }
  },
});

export const hem = definePaint({
  about: 'dashed blanket stitch along the border of a flat part',
  args: {
    c: tint,
    out: arg.choice('rect', [], 'outline of the part it follows'),
    inset: arg.number(0.1, 'distance from the edge'),
    w: arg.number(0.018, 'thickness of the thread'),
    dash: arg.number(0.05, 'length of a stitch'),
    gap: arg.number(0.045, 'gap between stitches'),
    radius: arg.maybe.number('corner radius of a rect'),
    a: arg.number(1, 'opacity'),
  },
  example: { p: 'hem', c: 'b', inset: 0.1 },
  draw(pen, { c, out, inset, w: width, dash, gap, radius, a }) {
    const { ctx, w, h } = pen;
    const options = { size: [w / pen.kx, h / pen.ky], ...(radius === undefined ? {} : { radius }) };
    const k = 1 - inset * 2;
    pen.stroke(c, width * pen.kx, a);
    ctx.lineCap = 'round';
    ctx.setLineDash([dash * pen.kx, gap * pen.kx]);
    pen.polygon(outline(out, options, 80).map(([x, y]) => [(0.5 + x * k) * w, (0.5 - y * k) * h]));
    ctx.stroke();
    ctx.setLineDash([]);
  },
});

export const panels = definePaint({
  about: 'four coloured quarters: kites, pinwheels, jackets',
  args: {
    cs: arg.colors(['a', 'b', 'b', 'a'], 'top left, top right, bottom left, bottom right'),
    mid: arg.number(0.5, 'height of the crossing'),
    seam: arg.maybe.color('double dashed seam'),
  },
  example: { p: 'panels', cs: ['a', 'b', 'b', 'a'], seam: '#ffffff' },
  draw(pen, { cs, mid, seam }) {
    const { ctx, w, h } = pen;
    const x = w / 2;
    const y = pen.y(mid);
    const quarters = [
      [-6, -6, x + 6, y + 6],
      [x, -6, w - x + 6, y + 6],
      [-6, y, x + 6, h - y + 6],
      [x, y, w - x + 6, h - y + 6],
    ];
    quarters.forEach(([left, top, width, height], i) => {
      pen.fill(cs[i % cs.length]);
      ctx.fillRect(left, top, width, height);
    });
    if (!seam) return;
    pen.stroke(seam, w * 0.008, 0.9);
    ctx.setLineDash([w * 0.022, w * 0.018]);
    for (const o of [-1, 1]) {
      pen.line(x + o * w * 0.028, 0, x + o * w * 0.028, h);
      pen.line(0, y + o * h * 0.026, w, y + o * h * 0.026);
    }
    ctx.setLineDash([]);
  },
});

export const dimples = definePaint({
  about: 'rows of little dents: thimbles, golf balls, waffles',
  args: {
    c: arg.color('a', 'colour of the part itself'),
    nu: arg.number(18, 'dents around'),
    nv: arg.number(6, 'rows'),
    r: arg.number(0.03, 'radius of a dent'),
    v: arg.numbers([0, 1], 'heights that are covered'),
  },
  example: { p: 'dimples', c: 'a', nu: 18, nv: 7, r: 0.03 },
  draw(pen, { c, nu, nv, r, v }) {
    const { ctx } = pen;
    const base = pen.color(c);
    const [rx, ry] = [r * pen.kx, r * pen.ky];
    for (let j = 0; j < nv; j++) {
      const y = pen.y(lerp(v[0], v[1], (j + 0.5) / nv));
      const light = ctx.createLinearGradient(0, y - ry, 0, y + ry);
      for (const [stop, amount] of [
        [0, -0.42],
        [0.5, -0.2],
        [0.86, 0.5],
        [1, 0.3],
      ]) {
        light.addColorStop(stop, css(shade(base, amount)));
      }
      ctx.fillStyle = light;
      for (const i of range(nu)) {
        ctx.beginPath();
        ctx.ellipse(pen.x((i + (j % 2) * 0.5) / nu), y, rx, ry, 0, 0, TAU);
        ctx.fill();
      }
    }
  },
});
