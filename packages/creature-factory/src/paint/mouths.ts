import { ellipse } from './brush.ts';
import { css, mix, type Rgb, shade } from './color.ts';
import type { Canvas2d } from './pen.ts';

export interface MouthArt {
  ink: Rgb;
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
  c.strokeStyle = css(art.ink);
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
