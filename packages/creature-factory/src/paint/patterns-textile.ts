import { lerp, range, TAU } from '../geometry/math.ts';
import { outline } from '../geometry/outlines.ts';
import * as arg from '../look/arguments.ts';
import { shade } from './color.ts';
import { definePaint } from './pen.ts';

/** Woven, knitted, sewn and written things. */
const alpha = arg.number(1, 'opacity 0..1');
const tint = arg.color('b', 'colour');
const heights = arg.numbers([0, 1], 'heights that are covered');

export const checks = definePaint({
  about: 'chessboard',
  args: {
    c: tint,
    nu: arg.number(12, 'squares around'),
    nv: arg.number(6, 'rows'),
    v: heights,
    a: alpha,
  },
  example: { p: 'checks', c: 'b', nu: 12, nv: 6 },
  draw(pen, { c, nu, nv, v, a }) {
    pen.fill(c, a);
    const across = pen.w / nu;
    const [top, bottom] = [pen.y(v[1]), pen.y(v[0])];
    const along = (bottom - top) / nv;
    for (let j = 0; j < nv; j++) {
      for (let i = j % 2; i < nu; i += 2) pen.ctx.fillRect(i * across, top + j * along, across + 0.5, along + 0.5);
    }
  },
});

export const argyle = definePaint({
  about: 'diamonds with a fine crossed line: socks, sweaters, jesters',
  args: {
    c: tint,
    c2: arg.maybe.color('colour of every second diamond'),
    line: arg.maybe.color('dashed lines across'),
    nu: arg.number(8, 'diamonds around'),
    nv: arg.number(3, 'rows'),
    v: heights,
    a: alpha,
  },
  example: { p: 'argyle', c: 'b', c2: 'a-20', line: '#fff6e6' },
  draw(pen, { c, c2, line, nu, nv, v, a }) {
    const { ctx } = pen;
    const across = pen.w / nu;
    const [top, bottom] = [pen.y(v[1]), pen.y(v[0])];
    const along = (bottom - top) / nv;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-6, top, pen.w + 12, bottom - top);
    ctx.clip();
    for (let j = 0; j <= nv * 2; j++) {
      for (let i = -1; i <= nu; i++) {
        const [x, y] = [(i + (j % 2 ? 1 : 0.5)) * across, top + (j * along) / 2];
        if (j % 2 === 0 || c2) {
          pen.fill(j % 2 ? (c2 ?? c) : c, a);
          pen.polygon([
            [x, y - along / 2],
            [x + across / 2, y],
            [x, y + along / 2],
            [x - across / 2, y],
          ]);
          ctx.fill();
        }
      }
    }
    if (line) {
      pen.stroke(line, across * 0.035, a * 0.9);
      ctx.setLineDash([across * 0.09, across * 0.07]);
      for (let i = -nv - 1; i <= nu + nv + 1; i++) {
        for (const side of [-1, 1]) {
          pen.line((i + 0.25) * across, top, (i + 0.25 + side * nv) * across, bottom);
        }
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  },
});

export const zigzag = definePaint({
  about: 'zigzag bands around the part: egg shells, chevrons, jumpers, monster teeth',
  args: {
    c: tint,
    at: arg.numbers([0.4, 0.6], 'heights of the lines'),
    w: arg.number(0.05, 'thickness'),
    n: arg.number(10, 'points around'),
    amp: arg.number(0.05, 'height of the points'),
    down: arg.flag(false, 'fills everything below the first line, like the lower half of an egg shell'),
    a: alpha,
  },
  example: { p: 'zigzag', c: 'b', at: [0.4, 0.55] },
  draw(pen, { c, at, w: width, n, amp, down, a }) {
    const { ctx } = pen;
    const line = (v: number, lift: number) =>
      range(n * 2 + 3).map((i) => [((i - 1) / (n * 2)) * pen.w, pen.y(v) - ((i % 2 ? 1 : -1) * amp + lift) * pen.ky]);
    pen.fill(c, a);
    if (down) {
      pen.polygon([...line(at[0], 0), [pen.w * 1.2, pen.h + 8], [-pen.w * 0.2, pen.h + 8]]);
      ctx.fill();
      return;
    }
    for (const v of at) {
      pen.polygon([...line(v, width / 2), ...line(v, -width / 2).reverse()]);
      ctx.fill();
    }
  },
});

export const weave = definePaint({
  about: 'basket weave or straw: hampers, baskets, straw hats, rugs, pie crust',
  args: {
    c: arg.color('a-22', 'colour of the shadows'),
    nu: arg.number(18, 'strands around'),
    nv: arg.number(8, 'rows'),
    a: arg.number(0.8, 'opacity'),
  },
  example: { p: 'weave', c: 'a-22', nu: 18, nv: 8 },
  draw(pen, { c, nu, nv, a }) {
    const { ctx } = pen;
    const [across, along] = [pen.w / nu, pen.h / nv];
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const lying = (i + j) % 2 === 0;
        const [x, y] = [i * across, j * along];
        ctx.fillStyle = lying ? 'rgba(255,255,255,.16)' : 'rgba(40,20,30,.05)';
        ctx.beginPath();
        ctx.roundRect(
          x + across * (lying ? -0.12 : 0.08),
          y + along * (lying ? 0.1 : -0.1),
          across * (lying ? 1.24 : 0.84),
          along * (lying ? 0.8 : 1.2),
          Math.min(across, along) * 0.3,
        );
        ctx.fill();
        // every strand dives under its neighbours
        pen.stroke(c, Math.min(across, along) * 0.13, a);
        if (lying) {
          pen.line(x, y + along * 0.08, x + across, y + along * 0.08);
          pen.line(x, y + along * 0.92, x + across, y + along * 0.92);
        } else {
          pen.line(x + across * 0.05, y, x + across * 0.05, y + along);
          pen.line(x + across * 0.95, y, x + across * 0.95, y + along);
        }
      }
    }
  },
});

/** Pixel motifs for knitting, read from top to bottom. */
const MOTIFS = [
  ['x.......', '.x.....x', '..x...x.', '...x.x..', '....x...'],
  ['....x...', '.x..x..x', '..xxxxx.', '....x...', '..xxxxx.', '.x..x..x', '....x...'],
  ['.xx.xx..', 'xxxxxxx.', '.xxxxx..', '..xxx...', '...x....'],
];

export const nordic = definePaint({
  about: 'rows of knitted motifs in small squares: winter jumpers, mittens, bobble hats',
  args: {
    c: tint,
    c2: arg.maybe.color('colour of the fine lines between the rows'),
    v: arg.numbers([0.15, 0.85], 'heights that are covered'),
    n: arg.number(8, 'motifs around'),
    rows: arg.numbers([0, 1, 2], 'which motifs, from top to bottom: 0 zigzag, 1 snowflake, 2 heart'),
    a: alpha,
  },
  example: { p: 'nordic', c: 'b', c2: 'a-30' },
  draw(pen, { c, c2, v, n, rows, a }) {
    const { ctx } = pen;
    const cell = pen.w / (n * 8);
    const total = rows.reduce((sum, r) => sum + (MOTIFS[r] ?? MOTIFS[0]).length + 3, 0);
    const [top, bottom] = [pen.y(v[1]), pen.y(v[0])];
    const high = (bottom - top) / total;
    let y = top;
    for (const r of rows) {
      const motif = MOTIFS[r] ?? MOTIFS[0];
      pen.fill(c2 ?? c, a);
      for (let i = 0; i < n * 8; i += 2) ctx.fillRect(i * cell, y + high * 0.5, cell * 1.02, high * 1.02);
      y += high * 2.2;
      pen.fill(c, a);
      motif.forEach((line, j) => {
        for (let i = 0; i < n * 8; i++) {
          if (line[i % 8] === 'x') ctx.fillRect(i * cell, y + j * high, cell * 1.02, high * 1.02);
        }
      });
      y += high * (motif.length + 0.8);
    }
  },
});

export const grid = definePaint({
  about: 'crossed lines: squared paper, waffles, quilted jackets ("slant": true), nets, tennis rackets',
  args: {
    c: tint,
    nu: arg.number(14, 'lines around'),
    nv: arg.number(8, 'rows'),
    w: arg.number(0.012, 'thickness'),
    slant: arg.flag(false, 'diamonds instead of squares'),
    dash: arg.flag(false, 'stitched instead of drawn'),
    a: alpha,
  },
  example: { p: 'grid', c: 'b', slant: true, dash: true, nu: 8, nv: 4 },
  draw(pen, { c, nu, nv, w: width, slant, dash, a }) {
    const { ctx, w, h } = pen;
    pen.stroke(c, width * pen.kx, a);
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash([0.026 * pen.kx, 0.028 * pen.kx]);
    if (slant) {
      const lean = (nv / nu) * w;
      for (let i = -nv; i <= nu + nv; i++) {
        pen.line((i / nu) * w, 0, (i / nu) * w + lean, h);
        pen.line((i / nu) * w, 0, (i / nu) * w - lean, h);
      }
    } else {
      for (let i = 0; i <= nu; i++) pen.line((i / nu) * w, -4, (i / nu) * w, h + 4);
      for (let j = 0; j <= nv; j++) pen.line(-4, (j / nv) * h, w + 4, (j / nv) * h);
    }
    ctx.setLineDash([]);
  },
});

export const honeycomb = definePaint({
  about: 'hexagons: honey, footballs, bath tiles, tortoises',
  args: {
    c: tint,
    fill: arg.maybe.color('colour of some cells'),
    nu: arg.number(10, 'cells around'),
    w: arg.number(0.16, 'thickness of the walls compared to a cell'),
    a: alpha,
  },
  example: { p: 'honeycomb', c: 'b', nu: 10 },
  draw(pen, { c, fill, nu, w: wall, a }) {
    const { ctx } = pen;
    const across = pen.w / nu;
    const r = across / Math.sqrt(3);
    const squeeze = pen.ky / pen.kx;
    const rows = Math.ceil(pen.h / (r * 1.5 * squeeze)) + 1;
    pen.stroke(c, across * wall, a);
    ctx.lineJoin = 'round';
    for (let j = -1; j < rows; j++) {
      for (let i = -1; i <= nu; i++) {
        const [x, y] = [(i + (j & 1 ? 0.5 : 0) + 0.5) * across, j * r * 1.5 * squeeze];
        pen.polygon(range(6).map((k) => [x + Math.sin((k / 6) * TAU) * r, y + Math.cos((k / 6) * TAU) * r * squeeze]));
        if (fill && (i * 3 + j * 5 + 40) % 4 === 0) {
          pen.fill(fill, a);
          ctx.fill();
        }
        ctx.stroke();
      }
    }
  },
});

export const stitches = definePaint({
  about: 'a sewn seam along your own line: teddy bears, patches, mended things',
  args: {
    c: tint,
    path: arg.points(
      [
        [0.5, 0.15],
        [0.5, 0.85],
      ],
      'points [u, v] of the seam',
    ),
    kind: arg.choice('run', ['run', 'cross', 'ladder'], 'run (dashes), cross (x x x), ladder (short bars across)'),
    size: arg.number(0.045, 'length of a stitch'),
    w: arg.number(0.013, 'thickness of the thread'),
    a: alpha,
  },
  example: {
    p: 'stitches',
    c: 'b',
    kind: 'cross',
    path: [
      [0.38, 0.3],
      [0.5, 0.42],
      [0.62, 0.3],
    ],
  },
  draw(pen, { c, path, kind, size, w: width, a }) {
    const { ctx, kx, ky } = pen;
    const points = path.map(([u, v]) => [pen.x(u), pen.y(v)]);
    pen.stroke(c, width * kx, a);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'run') {
      ctx.setLineDash([size * kx, size * kx * 0.8]);
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const long = Math.hypot((bx - ax) / kx, (by - ay) / ky);
      const n = Math.max(1, Math.round(long / (size * 1.25)));
      const [dx, dy] = [(bx - ax) / kx / long, (by - ay) / ky / long];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const [x, y] = [lerp(ax, bx, t), lerp(ay, by, t)];
        const bar = (along: number, over: number) => {
          const [sx, sy] = [(dx * along - dy * over) * size * kx * 0.5, (dy * along + dx * over) * size * ky * 0.5];
          pen.line(x - sx, y - sy, x + sx, y + sy);
        };
        if (kind === 'cross') {
          bar(0.8, 0.8);
          bar(0.8, -0.8);
        } else bar(0, 1);
      }
    }
  },
});

export const patch = definePaint({
  about: 'a sewn-on patch with its own print, for mended knees and explorers',
  args: {
    c: tint,
    at: arg.numbers([0.4, 0.4], '[u, v] of the middle'),
    size: arg.numbers([0.2, 0.18], '[width, height] in units'),
    out: arg.choice('rect', [], 'outline: rect, circle, heart, star...'),
    roll: arg.number(8, 'degrees'),
    seam: arg.color('#fff6e6', 'colour of the stitches'),
    print: arg.choice('none', ['none', 'dots', 'stripes', 'checks'], 'none, dots, stripes, or checks'),
    ink: arg.maybe.color('colour of the print'),
  },
  example: { p: 'patch', c: 'b', print: 'dots', at: [0.6, 0.4] },
  draw(pen, { c, at, size: [w, h], out, roll, seam, print, ink, ...rest }) {
    const { ctx, kx, ky } = pen;
    const points = (k: number) =>
      outline(out, { size: [w, h], radius: 0.03, ...rest }, 60).map(([x, y]) => [x * w * k, -y * h * k]);
    pen.wrap(at[0], (w * kx) / pen.w, (x) => {
      ctx.save();
      ctx.translate(x, pen.y(at[1]));
      ctx.scale(kx, ky);
      ctx.rotate((roll * Math.PI) / 180);
      pen.polygon(points(1));
      pen.fill(c);
      ctx.fill();
      ctx.save();
      ctx.clip();
      const mark = shade(pen.color(ink ?? c), ink ? 0 : 0.36);
      pen.fill(mark, 0.9);
      const step = Math.min(w, h) / 4;
      for (let j = -4; j <= 4; j++) {
        if (print === 'stripes') ctx.fillRect(j * step, -h, step * 0.42, h * 2);
        for (let i = -4; i <= 4; i++) {
          if (print === 'dots') {
            ctx.beginPath();
            ctx.arc((i + (j % 2) * 0.5) * step, j * step, step * 0.2, 0, TAU);
            ctx.fill();
          }
          if (print === 'checks' && (i + j) % 2 === 0) ctx.fillRect(i * step, j * step, step, step);
        }
      }
      ctx.restore();
      pen.polygon(points(0.84));
      pen.stroke(seam, 0.011);
      ctx.lineCap = 'round';
      ctx.setLineDash([0.024, 0.02]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });
  },
});

export const border = definePaint({
  about: 'solid border along the edge of a flat part: butterfly wings, cards, stamps, plates, flags',
  args: {
    c: tint,
    out: arg.choice('rect', [], 'outline of the part it follows'),
    w: arg.number(0.08, 'width of the border'),
    inset: arg.number(0, 'distance from the edge'),
    dots: arg.maybe.color('row of dots on the border'),
    n: arg.number(14, 'number of dots'),
    radius: arg.maybe.number('corner radius of a rect'),
    a: alpha,
  },
  example: { p: 'border', c: 'b', w: 0.09, dots: '#ffffff' },
  draw(pen, { c, out, w: width, inset, dots, n, radius, a, ...rest }) {
    const { ctx, w, h, kx, ky } = pen;
    const options = { ...rest, size: [w / kx, h / ky], ...(radius === undefined ? {} : { radius }) };
    const line = (distance: number, count: number) => {
      const [sx, sy] = [1 - (distance * 2 * kx) / w, 1 - (distance * 2 * ky) / h];
      return outline(out, options, count).map(([x, y]) => [(0.5 + x * sx) * w, (0.5 - y * sy) * h]);
    };
    pen.stroke(c, width * kx, a);
    ctx.lineJoin = 'round';
    pen.polygon(line(inset + width / 2, 120));
    ctx.stroke();
    if (!dots) return;
    pen.fill(dots, a);
    for (const [x, y] of line(inset + width / 2, n)) {
      ctx.beginPath();
      ctx.arc(x, y, width * kx * 0.24, 0, TAU);
      ctx.fill();
    }
  },
});

export const lines = definePaint({
  about: 'lines on paper: ruled, unreadable handwriting, printed text or music',
  args: {
    c: tint,
    n: arg.number(6, 'number of lines'),
    kind: arg.choice('rule', ['rule', 'hand', 'print', 'music'], 'rule, hand, print, or music'),
    u: arg.numbers([0.14, 0.86], 'left and right margin'),
    v: arg.numbers([0.14, 0.86], 'lowest and highest line'),
    w: arg.number(0.01, 'thickness'),
    a: arg.number(0.8, 'opacity'),
  },
  example: { p: 'lines', c: 'b', kind: 'hand' },
  draw(pen, { c, n, kind, u, v, w: width, a }) {
    const { ctx } = pen;
    pen.stroke(c, width * pen.ky, a);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const [left, right] = [pen.x(u[0]), pen.x(u[1])];
    for (let j = 0; j < n; j++) {
      const y = pen.y(lerp(v[1], v[0], n > 1 ? j / (n - 1) : 0.5));
      const end = j === n - 1 && kind !== 'rule' && kind !== 'music' ? lerp(left, right, 0.6) : right;
      const gap = ((v[1] - v[0]) * pen.h) / Math.max(1, n - 1);
      if (kind === 'rule') pen.line(left, y, end, y);
      else if (kind === 'print') {
        let x = left;
        for (let k = 0; x < end; k++) {
          const word = gap * (0.5 + ((k * 7 + j * 5) % 5) * 0.32);
          pen.line(x, y, Math.min(end, x + word), y);
          x += word + gap * 0.34;
        }
      } else if (kind === 'hand') {
        ctx.beginPath();
        for (let x = left, k = 0; x < end; x += gap * 0.13, k++) {
          const tall = (k * 5 + j * 3) % 11 < 2 ? 0.42 : 0.2;
          ctx.lineTo(x, y + (k % 2 ? -1 : 1) * gap * tall * ((k * 7 + j) % 9 === 0 ? 0 : 0.7));
        }
        ctx.stroke();
      } else {
        for (let s = 0; s < 5; s++) pen.line(left, y + (s - 2) * gap * 0.1, right, y + (s - 2) * gap * 0.1);
        pen.fill(c, a);
        for (let k = 0; k < 5; k++) {
          const [x, note] = [lerp(left, right, (k + 0.6) / 5), y + (((k * 3 + j * 2) % 5) - 2) * gap * 0.1];
          ctx.beginPath();
          ctx.ellipse(x, note, gap * 0.1, gap * 0.075, -0.4, 0, TAU);
          ctx.fill();
          pen.line(x + gap * 0.09, note, x + gap * 0.09, note - gap * 0.38);
        }
      }
    }
  },
});

export const label = definePaint({
  about: 'blank label with a frame and a small picture: jam jars, crates, suitcases, medicine bottles',
  args: {
    c: arg.color('#fff6e2', 'colour of the paper'),
    line: tint,
    at: arg.numbers([0.5, 0.45], '[u, v] of the middle'),
    size: arg.numbers([0.4, 0.28], '[width, height] in units'),
    out: arg.choice('rect', [], 'outline: rect, circle, scrap, tag, shield...'),
    icon: arg.maybe.text('outline printed in the middle: heart, star, leaf, drop...'),
    roll: arg.number(0, 'degrees'),
  },
  example: { p: 'label', line: 'b', icon: 'heart' },
  draw(pen, { c, line, at, size: [w, h], out, icon, roll, ...rest }) {
    const { ctx, kx, ky } = pen;
    const points = (k: number) =>
      outline(out, { size: [w, h], radius: 0.05, ...rest }, 80).map(([x, y]) => [x * (w - k * 2), -y * (h - k * 2)]);
    pen.wrap(at[0], (w * kx) / pen.w, (x) => {
      ctx.save();
      ctx.translate(x, pen.y(at[1]));
      ctx.scale(kx, ky);
      ctx.rotate((roll * Math.PI) / 180);
      pen.polygon(points(0));
      pen.fill(c);
      ctx.fill();
      pen.polygon(points(Math.min(w, h) * 0.08));
      pen.stroke(line, Math.min(w, h) * 0.035);
      ctx.stroke();
      if (icon) {
        const s = Math.min(w, h) * 0.5;
        pen.fill(line);
        pen.polygon(outline(icon, { size: [1, 1] }, 48).map(([px, py]) => [px * s, -py * s]));
        ctx.fill();
      }
      ctx.restore();
    });
  },
});
