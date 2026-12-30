import { ellipse } from './brush.ts';
import { css, mix, type Rgb, shade } from './color.ts';
import type { Canvas2d } from './pen.ts';

export interface MouthArt {
  ink: Rgb;
  /** Light colour for the lines, where the ink would be dark on dark. */
  chalk?: Rgb;
  tongue: Rgb;
  /** Width of the line. */
  line?: number;
}

interface Mouth {
  about: string;
  draw(c: Canvas2d, art: MouthArt): void;
}

/** A quadratic (6 numbers) or cubic (8 numbers) curve. */
function curve(c: Canvas2d, p: readonly number[]): void {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
  else c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
  c.stroke();
}

function open(c: Canvas2d, art: MouthArt, outline: () => void, tongueY: number, teeth = false): void {
  outline();
  c.fillStyle = css(shade(mix(art.ink, [0.55, 0.1, 0.2], 0.5), -0.1));
  c.fill();
  c.save();
  outline();
  c.clip();
  ellipse(c, 0, tongueY, 0.42, 0.34);
  const wet = c.createLinearGradient(0, tongueY - 0.3, 0, tongueY + 0.3);
  wet.addColorStop(0, css(shade(art.tongue, 0.12)));
  wet.addColorStop(1, css(art.tongue));
  c.fillStyle = wet;
  c.fill();
  if (teeth) {
    c.fillStyle = '#fffdf6';
    c.beginPath();
    c.roundRect(-0.21, -0.34, 0.2, 0.34, 0.06);
    c.roundRect(0.01, -0.34, 0.2, 0.34, 0.06);
    c.fill();
  }
  c.restore();
  c.lineWidth = 0.1;
  outline();
  c.stroke();
}

/** Laughing bow: corner x, corner y, dip of the upper lip, lowest point. */
const laughing = (c: Canvas2d, x: number, y: number, lip: number, low: number) => () => {
  c.beginPath();
  c.moveTo(-x, y);
  c.quadraticCurveTo(0, lip, x, y);
  c.quadraticCurveTo(x * 0.95, low - 0.02, 0, low);
  c.quadraticCurveTo(-x * 0.95, low - 0.02, -x, y);
  c.closePath();
};

/** Rounded strip of teeth, w and h are half sizes. */
function row(c: Canvas2d, art: MouthArt, [w, h]: number[], gaps: number): void {
  c.beginPath();
  c.moveTo(-w, -h);
  c.quadraticCurveTo(0, -h * 0.5, w, -h);
  c.quadraticCurveTo(w * 1.02, h * 0.9, 0, h * 1.25);
  c.quadraticCurveTo(-w * 1.02, h * 0.9, -w, -h);
  c.closePath();
  c.fillStyle = '#fffdf6';
  c.fill();
  c.save();
  c.strokeStyle = css(art.ink);
  c.lineWidth = 0.045;
  for (let i = 1; i <= gaps; i++) {
    const x = -w + (2 * w * i) / (gaps + 1);
    curve(c, [x, -h * 0.76, x, 0, x * 0.98, h * 0.98]);
  }
  c.restore();
  c.lineWidth = 0.1;
  c.beginPath();
  c.moveTo(-w, -h);
  c.quadraticCurveTo(0, -h * 0.5, w, -h);
  c.quadraticCurveTo(w * 1.02, h * 0.9, 0, h * 1.25);
  c.quadraticCurveTo(-w * 1.02, h * 0.9, -w, -h);
  c.closePath();
  c.stroke();
}

const tooth = (c: Canvas2d, points: readonly number[][]) => {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  c.closePath();
  c.fillStyle = '#fffdf6';
  c.fill();
  c.lineWidth = 0.06;
  c.stroke();
};

export const MOUTHS: Record<string, Mouth> = {
  smile: { about: 'simple smile', draw: (c) => curve(c, [-0.4, -0.12, 0, 0.42, 0.4, -0.12]) },
  grin: {
    about: 'wide smile with dimples',
    draw(c) {
      curve(c, [-0.55, -0.16, 0, 0.6, 0.55, -0.16]);
      curve(c, [-0.62, -0.08, -0.58, -0.2, -0.48, -0.24]);
      curve(c, [0.62, -0.08, 0.58, -0.2, 0.48, -0.24]);
    },
  },
  smirk: { about: 'crooked, cheeky', draw: (c) => curve(c, [-0.36, 0.08, -0.1, 0.34, 0.2, 0.2, 0.42, -0.2]) },
  cat: {
    about: 'the w of cats, otters and rabbits',
    draw(c) {
      curve(c, [-0.52, -0.1, -0.46, 0.34, -0.06, 0.34, 0, -0.08]);
      curve(c, [0.52, -0.1, 0.46, 0.34, 0.06, 0.34, 0, -0.08]);
    },
  },
  tiny: { about: 'very small smile', draw: (c) => curve(c, [-0.2, 0, 0, 0.24, 0.2, 0]) },
  shy: { about: 'wavy, unsure', draw: (c) => curve(c, [-0.34, 0.02, -0.12, -0.2, 0.1, 0.26, 0.34, -0.02]) },
  flat: { about: 'straight, deadpan', draw: (c) => curve(c, [-0.3, 0, 0, 0.04, 0.3, 0]) },
  frown: {
    about: 'sulking',
    draw(c) {
      curve(c, [-0.44, 0.26, 0, -0.3, 0.44, 0.26]);
      curve(c, [-0.52, 0.16, -0.48, 0.3, -0.38, 0.36]);
      curve(c, [0.52, 0.16, 0.48, 0.3, 0.38, 0.36]);
    },
  },
  pout: { about: 'small sad bow', draw: (c) => curve(c, [-0.26, 0.16, 0, -0.2, 0.26, 0.16]) },
  wobble: {
    about: 'trembling line, about to cry',
    draw(c) {
      curve(c, [-0.42, 0.1, -0.28, -0.16, -0.14, -0.04]);
      curve(c, [-0.14, -0.04, 0, 0.18, 0.14, -0.04]);
      curve(c, [0.14, -0.04, 0.28, -0.16, 0.42, 0.1]);
    },
  },
  zigzag: {
    about: 'stitched or drawn zigzag: puppets, scribbles',
    draw(c) {
      c.beginPath();
      [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].forEach((x, i) => {
        const y = i % 2 ? 0.14 : -0.08;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.stroke();
    },
  },
  whistle: {
    about: 'tiny round o, pursed lips that whistle',
    draw: (c, a) => open(c, a, () => ellipse(c, 0, 0, 0.13, 0.14), 0.3),
  },
  kiss: {
    about: 'pursed lips like a small 3',
    draw(c) {
      curve(c, [-0.06, -0.26, 0.24, -0.24, 0.02, 0]);
      curve(c, [0.02, 0, 0.24, 0.24, -0.06, 0.26]);
    },
  },
  tongue: {
    about: 'smile with the tip of the tongue out',
    draw(c, a) {
      c.save();
      c.fillStyle = css(a.tongue);
      c.beginPath();
      c.roundRect(-0.02, 0.05, 0.3, 0.38, [0, 0, 0.15, 0.15]);
      c.fill();
      c.lineWidth = 0.075;
      c.stroke();
      c.restore();
      curve(c, [-0.44, -0.12, 0, 0.36, 0.44, -0.12]);
    },
  },
  teeth: {
    about: 'proud grin with a full row of teeth',
    draw: (c, a) => row(c, a, [0.56, 0.24], 5),
  },
  chatter: {
    about: 'clenched, chattering teeth: cold or very scared',
    draw(c, a) {
      row(c, a, [0.44, 0.2], 0);
      c.strokeStyle = css(a.ink);
      c.lineWidth = 0.055;
      c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(-0.44 + i * 0.11, i % 2 ? 0.06 : -0.05);
      c.stroke();
    },
  },
  gap: {
    about: 'laughing mouth with a tooth missing',
    draw(c, a) {
      const mouth = laughing(c, 0.58, -0.26, -0.14, 0.56);
      open(c, a, mouth, 0.56);
      c.save();
      mouth();
      c.clip();
      c.fillStyle = '#fffdf6';
      c.beginPath();
      c.roundRect(-0.36, -0.34, 0.22, 0.36, 0.05);
      c.roundRect(0.12, -0.34, 0.24, 0.38, 0.05);
      c.fill();
      c.restore();
      c.lineWidth = 0.1;
      mouth();
      c.stroke();
    },
  },
  lips: {
    about: 'full painted lips in the colour of "tongue": divas, dolls',
    draw(c, a) {
      c.fillStyle = css(a.tongue);
      c.beginPath();
      c.moveTo(-0.44, 0);
      c.bezierCurveTo(-0.28, -0.26, -0.1, -0.3, 0, -0.16);
      c.bezierCurveTo(0.1, -0.3, 0.28, -0.26, 0.44, 0);
      c.bezierCurveTo(0.24, 0.36, -0.24, 0.36, -0.44, 0);
      c.fill();
      c.strokeStyle = css(shade(a.tongue, -0.5));
      c.lineWidth = 0.06;
      curve(c, [-0.44, 0, -0.16, 0.12, 0.16, 0.12, 0.44, 0]);
    },
  },
  stitch: {
    about: 'sewn smile with small stitches: plush toys, scarecrows, patched things',
    draw(c) {
      c.lineWidth = 0.09;
      curve(c, [-0.5, -0.12, 0, 0.42, 0.5, -0.12]);
      for (const [x, y, lean] of [
        [-0.34, 0.03, -0.12],
        [-0.12, 0.14, -0.04],
        [0.12, 0.14, 0.04],
        [0.34, 0.03, 0.12],
      ]) {
        curve(c, [x + lean, y - 0.13, x, y, x - lean, y + 0.13]);
      }
    },
  },
  bars: {
    about: 'sound bars in the colour of "tongue": robots, radios, consoles',
    draw(c, a) {
      c.strokeStyle = css(a.tongue);
      c.lineWidth = 0.13;
      [0.08, 0.22, 0.3, 0.16, 0.24, 0.1].forEach((tall, i) => {
        const x = (i - 2.5) * 0.19;
        curve(c, [x, -tall, x, 0, x, tall]);
      });
    },
  },
  o: { about: 'small surprised o', draw: (c, a) => open(c, a, () => ellipse(c, 0, 0, 0.22, 0.28), 0.3) },
  yawn: { about: 'big yawn', draw: (c, a) => open(c, a, () => ellipse(c, 0, 0, 0.38, 0.56), 0.5) },
  open: { about: 'happy open mouth', draw: (c, a) => open(c, a, laughing(c, 0.52, -0.26, -0.1, 0.58), 0.52) },
  laugh: { about: 'laughing out loud', draw: (c, a) => open(c, a, laughing(c, 0.7, -0.3, -0.12, 0.68), 0.62) },
  tooth: {
    about: 'smile with one little tooth',
    draw(c) {
      curve(c, [-0.42, -0.12, 0, 0.36, 0.42, -0.12]);
      tooth(c, [
        [0.02, 0.1],
        [0.24, 0.03],
        [0.2, 0.32],
        [0.06, 0.34],
      ]);
    },
  },
  buck: {
    about: 'two big front teeth: beavers, hares, zippers',
    draw(c) {
      c.beginPath();
      c.fillStyle = '#fffdf6';
      c.roundRect(-0.19, 0.02, 0.19, 0.36, [0, 0, 0.07, 0.07]);
      c.roundRect(0, 0.02, 0.19, 0.36, [0, 0, 0.07, 0.07]);
      c.fill();
      c.lineWidth = 0.06;
      c.stroke();
      c.lineWidth = 0.14;
      curve(c, [-0.44, -0.1, 0, 0.22, 0.44, -0.1]);
    },
  },
  fangs: {
    about: 'friendly little vampire',
    draw(c) {
      curve(c, [-0.46, -0.1, 0, 0.36, 0.46, -0.1]);
      for (const k of [-1, 1]) {
        tooth(c, [
          [k * 0.33, 0.03],
          [k * 0.13, 0.12],
          [k * 0.21, 0.36],
        ]);
      }
    },
  },
  bucktooth: {
    about: 'laughing mouth with two upper teeth',
    draw: (c, a) => open(c, a, laughing(c, 0.56, -0.28, -0.12, 0.6), 0.56, true),
  },
};

export function drawMouth(c: Canvas2d, w: number, h: number, name: string, art: MouthArt): void {
  const mouth = MOUTHS[name];
  if (!mouth) throw new Error(`Unknown mouth "${name}"`);
  c.translate(w / 2, h / 2);
  c.scale(Math.min(w, h) / 2, Math.min(w, h) / 2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = css(art.chalk ?? art.ink);
  c.lineWidth = art.line ?? 0.14;
  mouth.draw(c, art);
}

export const BLUSH_KINDS = ['soft', 'lines', 'freckles'] as const;

/** Opacity of an airbrushed cheek from the middle to the rim. */
export const CHEEK: readonly (readonly [number, number])[] = [
  [0, 0.82],
  [0.45, 0.55],
  [1, 0],
];

/** Crisp strokes on top of the airbrushed cheek. */
export function drawCheekMarks(c: Canvas2d, w: number, h: number, color: Rgb, kind: string): void {
  c.translate(w / 2, h / 2);
  c.scale(w / 2, h / 2);
  if (kind === 'lines') {
    c.strokeStyle = css(shade(color, -0.25));
    c.lineWidth = 0.09;
    c.lineCap = 'round';
    for (const x of [-0.3, 0, 0.3]) curve(c, [x + 0.1, -0.2, x, 0, x - 0.1, 0.2]);
  }
  if (kind === 'freckles') {
    c.fillStyle = css(shade(color, -0.45));
    for (const [x, y, r] of [
      [-0.34, -0.12, 0.07],
      [0.02, 0.14, 0.085],
      [0.34, -0.16, 0.065],
    ]) {
      ellipse(c, x, y, r, r * 1.3);
      c.fill();
    }
  }
}
