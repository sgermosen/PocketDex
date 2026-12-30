import { clamp, lerp, TAU } from '../geometry/math.ts';
import { brush, ellipse, sparkle, trace } from './brush.ts';
import { css, mix, type Rgb, shade } from './color.ts';
import type { Canvas2d } from './pen.ts';

/**
 * The house style: dark "berry" eyes with a coloured glow at the bottom (light caught inside glass), one
 * round highlight and one four-pointed memory spark. The spark is missing while a creature is misted.
 */
export type EyeFrame = 'open' | 'closed' | 'happy' | 'grumpy' | 'sad' | 'wow';
export const EYE_FRAMES: readonly EyeFrame[] = ['open', 'closed', 'happy', 'grumpy', 'sad', 'wow'];

export interface EyeShape {
  about?: string;
  /** Half size in the cell. */
  rx: number;
  ry: number;
  /** Wider at the bottom. */
  egg: number;
  /** Share of the eye covered by the upper lid. */
  lid?: number;
  /** Outer corner lower (+, gentle) or higher (-, bold). */
  tilt?: number;
  /** How much the lid line is rounded. */
  arch?: number;
  /** Smiling lower lid. */
  low?: number;
  /** Direction of the gaze. */
  look?: number[];
  /** Number of lashes. */
  lash?: number;
  bag?: boolean;
  crease?: boolean;
  worry?: boolean;
  /** A bold brow. `false`: never a painted one, not even in a mood, for creatures with brows of their own. */
  brow?: boolean;
  /** Coloured iris with a round pupil. */
  iris?: boolean;
  /** White around the iris. */
  white?: boolean;
  /** Simple bead without lids and lashes. */
  bead?: boolean;
  /** Shape of the pupil of an iris: round, slit (dragon) or bar (goat, frog). */
  pupil?: 'round' | 'slit' | 'bar';
  /** Sewn-on button with a cross of thread. */
  button?: boolean;
  /** Glowing display instead of an eye. */
  led?: boolean;
  /** Stays shut while the creature is calm. */
  shut?: 'happy' | 'closed';
}

export const EYES: Record<string, EyeShape> = {
  round: { about: 'big and round, the friendliest', rx: 0.53, ry: 0.57, egg: 0.03, lash: 0 },
  oval: { about: 'tall with one lash, the standard', rx: 0.45, ry: 0.6, egg: 0.05 },
  bean: { about: 'round with a smile in the lower lid', rx: 0.53, ry: 0.53, egg: 0.1, low: 0.12, lash: 0 },
  sleepy: {
    about: 'half covered by a heavy lid',
    rx: 0.54,
    ry: 0.54,
    egg: 0.05,
    lid: 0.47,
    tilt: 0.16,
    arch: 0.05,
    bag: true,
    lash: 0,
  },
  wise: {
    about: 'kind old eyes with a crease above',
    rx: 0.52,
    ry: 0.55,
    egg: 0.05,
    lid: 0.34,
    tilt: 0.24,
    arch: 0.16,
    crease: true,
    low: 0.1,
    lash: 0,
  },
  shy: { about: 'looks aside, worried brows', rx: 0.46, ry: 0.55, egg: 0.06, look: [0.2, 0.14], worry: true },
  brave: {
    about: 'bold brows, determined',
    rx: 0.47,
    ry: 0.57,
    egg: 0.04,
    lid: 0.12,
    tilt: -0.22,
    arch: 0.1,
    brow: true,
    lash: 0,
  },
  dreamy: { about: 'three long lashes', rx: 0.52, ry: 0.6, egg: 0.06, lash: 3 },
  cat: {
    about: 'coloured iris ("iris") under a slanted lid',
    rx: 0.54,
    ry: 0.55,
    egg: 0.02,
    iris: true,
    lid: 0.1,
    tilt: -0.14,
    arch: 0.14,
  },
  stern: {
    about: 'strict half-lids and strong brows, warm underneath',
    rx: 0.5,
    ry: 0.52,
    egg: 0.04,
    lid: 0.3,
    tilt: -0.12,
    arch: 0.04,
    brow: true,
    lash: 0,
  },
  wide: {
    about: 'white eyeball with a coloured iris: puppets, frogs, robots',
    rx: 0.56,
    ry: 0.58,
    egg: 0.02,
    white: true,
    iris: true,
    lash: 0,
  },
  puppy: {
    about: 'round and drooping, asks for a biscuit',
    rx: 0.52,
    ry: 0.54,
    egg: 0.08,
    lid: 0.1,
    tilt: 0.3,
    arch: 0.16,
    worry: true,
    lash: 0,
    look: [0, -0.1],
  },
  owl: {
    about: 'very round, a wide coloured ring ("iris") around the pupil',
    rx: 0.56,
    ry: 0.56,
    egg: 0,
    iris: true,
    lash: 0,
  },
  dragon: {
    about: 'coloured iris with an upright slit',
    rx: 0.52,
    ry: 0.56,
    egg: 0.02,
    iris: true,
    pupil: 'slit',
    lid: 0.14,
    tilt: -0.18,
    arch: 0.12,
    lash: 0,
  },
  frog: {
    about: 'coloured iris with a lying pupil: frogs, goats',
    rx: 0.56,
    ry: 0.53,
    egg: 0,
    iris: true,
    pupil: 'bar',
    lash: 0,
  },
  button: {
    about: 'sewn-on button, colour in "iris": dolls, socks, teddy bears',
    rx: 0.5,
    ry: 0.5,
    egg: 0,
    button: true,
    bead: true,
    lash: 0,
  },
  led: {
    about: 'glowing pill on a display, colour in "glow": robots, clocks, consoles',
    rx: 0.27,
    ry: 0.5,
    egg: 0,
    led: true,
    bead: true,
    lash: 0,
  },
  smiling: {
    about: 'closed in a happy arch, opens only in surprise',
    rx: 0.5,
    ry: 0.55,
    egg: 0.04,
    shut: 'happy',
    lash: 0,
  },
  asleep: {
    about: 'closed, for creatures that sleep through everything',
    rx: 0.5,
    ry: 0.55,
    egg: 0.04,
    shut: 'closed',
  },
  bead: {
    about: 'small shiny bead without lashes, for minimal faces: use a small "size"',
    rx: 0.5,
    ry: 0.54,
    egg: 0,
    bead: true,
    lash: 0,
  },
};

export interface EyeArt {
  kind: string;
  shape?: Partial<EyeShape>;
  ink: Rgb;
  /** Light colour for the lines of closed eyes and brows, where the ink would be dark on dark. */
  chalk?: Rgb;
  glow: Rgb;
  iris?: Rgb;
  skin: Rgb;
}

/** Where an eye sits: -1 the viewer's left, 1 right, 0 one eye alone in the middle, whose corners are both outer ones. */
export type Side = -1 | 0 | 1;

const WHITE: Rgb = [1, 1, 1];

function eyeball(c: Canvas2d, rx: number, ry: number, egg: number, grow = 0): void {
  const points: number[][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * TAU;
    points.push([Math.cos(a) * (rx + grow) * (1 + egg * Math.sin(a)), Math.sin(a) * (ry + grow)]);
  }
  trace(c, points);
}

type Shape = Required<Pick<EyeShape, 'rx' | 'ry' | 'egg' | 'lid' | 'tilt' | 'arch' | 'low' | 'look'>> & EyeShape;

const outerCorners = (side: Side): number[] => (side ? [side] : [-1, 1]);

/** Where the lid line meets the outline of the eye: [inner, outer] end points. */
function lidEnds(s: Shape, side: Side): number[][] {
  const y = -s.ry + 2 * s.ry * s.lid;
  const find = (direction: number) => {
    const tilt = s.tilt * (side ? direction * side : 1);
    let x = direction * s.rx * 0.9;
    for (let k = 0; k < 5; k++) {
      const height = clamp((y + tilt * Math.abs(x)) / s.ry, -0.98, 0.98);
      x = direction * s.rx * Math.sqrt(1 - height * height) * (1 + s.egg * height);
    }
    return [x, y + tilt * Math.abs(x)];
  };
  return [find(side ? -side : -1), find(side || 1)];
}

function closedLine(c: Canvas2d, s: Shape, side: Side, frame: 'happy' | 'closed', lashes: boolean): void {
  const r = s.rx * 1.06;
  const corners = lashes ? outerCorners(side) : [];
  if (frame === 'happy') {
    // two brush strokes meeting in a soft arch
    brush(c, [-r, 0.2, -r * 0.72, -0.36, 0, -0.36], 0.13, 0.2, 0.2);
    brush(c, [r, 0.2, r * 0.72, -0.36, 0, -0.36], 0.13, 0.2, 0.2);
    for (const k of corners)
      brush(c, [k * r * 0.86, -0.1, k * (r + 0.02), -0.16, k * (r + 0.16), -0.24], 0.1, 0.08, 0.05);
    return;
  }
  const far = side || 1;
  brush(c, [-far * r, 0.05, 0, 0.42, far * r, 0.05], side ? 0.09 : 0.14, 0.17, 0.14);
  for (const k of corners) {
    brush(c, [k * r * 0.8, 0.14, k * r, 0.18, k * (r + 0.14), 0.26], 0.1, 0.08, 0.05);
    brush(c, [k * r * 0.98, 0.05, k * (r + 0.08), 0.06, k * (r + 0.19), 0.06], 0.1, 0.08, 0.05);
  }
}

/** Shade around the eye, airbrushed in a deeper, more saturated tone of the skin itself, never in grey. */
export interface Socket {
  color: Rgb;
  /** Half width and half height in half cells. */
  rx: number;
  ry: number;
  stops: [number, number][];
}

/**
 * It is part of the skin and stays when the eye closes. So it is a soft rim that leaves the place of the eye itself free: a full spot
 * would look like a bruise behind closed lids.
 */
export function socketOf(art: EyeArt): Socket | null {
  const { rx, ry, shut } = moodShape(art.kind, art.shape, 'open');
  // the shade would show around lids that are always closed
  if (shut) return null;
  const reach = 1.5;
  const rim = 1 / reach;
  return {
    color: art.skin.map((v) => 0.94 * v ** 2.4) as unknown as Rgb,
    rx: rx * reach,
    ry: ry * reach,
    stops: [
      [0, 0],
      [rim * 0.45, 0],
      [rim * 0.95, 0.27],
      [rim * 1.15, 0.2],
      [1, 0],
    ],
  };
}

function irisEye(c: Canvas2d, s: Shape, ink: Rgb, iris: Rgb, wide: boolean): void {
  if (s.white) {
    const ball = c.createLinearGradient(0, -s.ry, 0, s.ry);
    ball.addColorStop(0, css([0.86, 0.87, 0.92]));
    ball.addColorStop(0.45, css(WHITE));
    ball.addColorStop(1, css([1, 0.98, 0.95]));
    c.fillStyle = ball;
    c.fillRect(-1, -1, 2, 2);
  }
  const k = s.white ? 0.66 : 1;
  const cx = s.look[0] * 0.55;
  const cy = s.look[1] * 0.5 + (s.white ? 0.03 : 0);
  const [rx, ry] = [s.rx * k, s.ry * k];
  const light = c.createLinearGradient(0, cy - ry, 0, cy + ry);
  light.addColorStop(0, css(shade(iris, -0.5)));
  light.addColorStop(0.5, css(iris));
  light.addColorStop(1, css(shade(iris, 0.5)));
  c.fillStyle = light;
  if (s.white) ellipse(c, cx, cy, rx, ry);
  else {
    c.beginPath();
    c.rect(-1, -1, 2, 2);
  }
  c.fill();
  const open = wide ? 0.46 : 0.62;
  if (s.pupil && s.pupil !== 'round') {
    const [w, h] = s.pupil === 'slit' ? [rx * (wide ? 0.3 : 0.2), ry * 0.76] : [rx * 0.66, ry * (wide ? 0.34 : 0.25)];
    c.fillStyle = css(shade(ink, -0.3));
    ellipse(c, cx, cy, w, h);
    c.fill();
  } else {
    const pupil = c.createRadialGradient(cx, cy + 0.02, rx * 0.2, cx, cy + 0.02, rx * (open + 0.12));
    pupil.addColorStop(0, css(shade(ink, -0.4)));
    pupil.addColorStop(0.8, css(ink));
    pupil.addColorStop(1, css(ink, 0));
    c.fillStyle = pupil;
    ellipse(c, cx, cy + 0.02, rx * open, ry * open * 1.34);
    c.fill();
  }
  c.strokeStyle = css(ink);
  c.lineWidth = s.white ? 0.06 : 0.15;
  if (s.white) ellipse(c, cx, cy, rx, ry);
  else eyeball(c, s.rx, s.ry, s.egg);
  c.stroke();
}

function berryEye(c: Canvas2d, s: Shape, ink: Rgb, light: Rgb): void {
  const base = c.createLinearGradient(0, -s.ry, 0, s.ry);
  base.addColorStop(0, css(shade(ink, -0.4)));
  base.addColorStop(0.5, css(ink));
  base.addColorStop(1, css(mix(ink, light, 0.55)));
  c.fillStyle = base;
  c.fillRect(-1, -1, 2, 2);
  // light caught inside the glass: a glowing crescent resting on the lower rim
  const crescent = c.createRadialGradient(0, s.ry * 0.86, 0.02, 0, s.ry * 0.7, s.ry * 0.98);
  crescent.addColorStop(0, css(mix(light, WHITE, 0.45), 1));
  crescent.addColorStop(0.32, css(light, 0.95));
  crescent.addColorStop(0.7, css(light, 0.35));
  crescent.addColorStop(1, css(light, 0));
  c.fillStyle = crescent;
  c.fillRect(-1, -1, 2, 2);
  const px = s.look[0] * 0.55;
  const py = -0.06 + s.look[1] * 0.5;
  const pupil = c.createRadialGradient(px, py, 0.02, px, py, s.rx * 0.92);
  pupil.addColorStop(0, css(shade(ink, -0.5), 1));
  pupil.addColorStop(0.62, css(shade(ink, -0.35), 0.92));
  pupil.addColorStop(1, css(ink, 0));
  c.fillStyle = pupil;
  ellipse(c, px, py, s.rx * 0.92, s.ry * 0.78);
  c.fill();
  // thin rim light on the glass
  c.strokeStyle = css(mix(light, WHITE, 0.5), 0.5);
  c.lineWidth = 0.035;
  c.beginPath();
  c.ellipse(0, 0, s.rx * 0.9, s.ry * 0.91, 0, Math.PI * 0.18, Math.PI * 0.82);
  c.stroke();
}

function buttonEye(c: Canvas2d, s: Shape, ink: Rgb, color: Rgb): void {
  const face = c.createLinearGradient(0, -s.ry, 0, s.ry);
  face.addColorStop(0, css(shade(color, 0.16)));
  face.addColorStop(1, css(shade(color, -0.2)));
  c.fillStyle = face;
  ellipse(c, 0, 0, s.rx, s.ry);
  c.fill();
  c.strokeStyle = css(shade(color, -0.42));
  c.lineWidth = 0.05;
  ellipse(c, 0, 0, s.rx - 0.03, s.ry - 0.03);
  c.stroke();
  c.strokeStyle = css(shade(color, 0.34), 0.8);
  ellipse(c, 0, 0.012, s.rx * 0.74, s.ry * 0.74);
  c.stroke();
  c.strokeStyle = css(ink);
  c.lineWidth = 0.085;
  c.beginPath();
  for (const k of [-1, 1]) {
    c.moveTo(-0.13, -0.13 * k);
    c.lineTo(0.13, 0.13 * k);
  }
  c.stroke();
}

/** A lit pill, brighter in the middle, with a faint glow around it. */
function ledEye(c: Canvas2d, s: Shape, light: Rgb, frame: EyeFrame): void {
  const tall = frame === 'wow' ? 1.12 : frame === 'grumpy' || frame === 'sad' ? 0.6 : 1;
  const pill = (grow: number) => {
    c.beginPath();
    c.roundRect(-s.rx - grow, -s.ry * tall - grow, (s.rx + grow) * 2, (s.ry * tall + grow) * 2, s.rx + grow);
  };
  c.fillStyle = css(shade(light, -0.45));
  pill(0.09);
  c.fill();
  const glow = c.createLinearGradient(0, -s.ry, 0, s.ry);
  glow.addColorStop(0, css(mix(light, WHITE, 0.6)));
  glow.addColorStop(1, css(light));
  c.fillStyle = glow;
  pill(0);
  c.fill();
}

function highlights(c: Canvas2d, s: Shape, frame: EyeFrame): void {
  if (frame === 'grumpy') {
    c.fillStyle = 'rgba(255,255,255,.6)';
    ellipse(c, -s.rx * 0.34, 0.1, 0.07, 0.055, -0.4);
    c.fill();
    return;
  }
  const hx = s.look[0] * 0.5;
  const hy = s.look[1] * 0.35 + s.lid * s.ry * 0.95;
  const k = (1 - s.lid * 0.42) * (frame === 'wow' ? 1.12 : 1);
  c.fillStyle = '#fff';
  ellipse(c, -s.rx * 0.34 + hx, -s.ry * 0.42 + hy, s.rx * 0.34 * k, s.ry * 0.28 * k, -0.45);
  c.fill();
  if (s.bead) return;
  if (frame === 'sad') {
    // a tear that has not fallen yet
    c.globalAlpha = 0.8;
    ellipse(c, s.rx * 0.2, s.ry * 0.66, s.rx * 0.5, s.ry * 0.13, -0.12);
    c.fill();
    c.globalAlpha = 1;
    return;
  }
  sparkle(c, s.rx * 0.4 + hx * 0.7, s.ry * 0.3 + hy * 0.32, 0.22 * (0.7 + 0.3 * k));
  c.fill();
  c.globalAlpha = 0.85;
  ellipse(c, -s.rx * 0.5 + hx * 0.4, s.ry * 0.34 + hy * 0.2, 0.048, 0.048);
  c.fill();
  c.globalAlpha = 1;
}

function lidAndLashes(c: Canvas2d, s: Shape, side: Side, skin: Rgb, lash: Rgb, lashes: number): void {
  const flick = (k: number, [x, y]: readonly number[], dx: number, dy: number, w: number) =>
    brush(c, [x, y, x + k * dx * 0.55, y + dy * 0.25, x + k * dx, y + dy], w, w * 0.8, 0.03);
  if (s.lid > 0) {
    const [a, b] = lidEnds(s, side);
    const mx = (a[0] + b[0]) / 2;
    const bend = side ? 0 : s.tilt * (b[0] - a[0]);
    const my = (a[1] + b[1]) / 2 - bend - s.arch * 2 * s.rx;
    c.save();
    eyeball(c, s.rx, s.ry, s.egg, 0.035);
    c.clip();
    c.beginPath();
    c.moveTo(a[0] * 1.3, a[1] - (b[1] - a[1]) * 0.15);
    c.lineTo(a[0], a[1]);
    c.quadraticCurveTo(mx, my, b[0], b[1]);
    c.lineTo(b[0] * 1.3, b[1] + (b[1] - a[1]) * 0.15);
    c.lineTo(b[0] * 1.3, -1);
    c.lineTo(a[0] * 1.3, -1);
    c.closePath();
    const lid = c.createLinearGradient(0, -s.ry, 0, my + 0.12);
    lid.addColorStop(0, css(shade(skin, 0.1)));
    lid.addColorStop(1, css(shade(skin, -0.14)));
    c.fillStyle = lid;
    c.fill();
    c.restore();
    c.fillStyle = css(lash);
    brush(c, [a[0], a[1], mx, my, b[0], b[1]], side ? 0.08 : 0.17, 0.16, 0.17);
    for (const k of outerCorners(side)) {
      const corner = k === (side || 1) ? b : a;
      if (lashes) flick(k, corner, 0.17, s.tilt < 0 ? -0.12 : -0.05, 0.14);
      if (lashes > 1) flick(k, [corner[0] - k * 0.12, corner[1] - 0.06], 0.16, -0.16, 0.1);
    }
    return;
  }
  // eyeliner: fine at the inner corner, full at the outer one, drawn as a single tapered shape
  c.fillStyle = css(lash);
  const outer: number[][] = [];
  const inner: number[][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const angle = side ? lerp(Math.PI * 1.08, Math.PI * 2.08, t) : lerp(Math.PI * 0.97, Math.PI * 2.03, t);
    const w = side
      ? (0.03 + 0.12 * t ** 0.8) * 0.5 * Math.min(1, (1 - t) * 9 + 0.15)
      : 0.075 * Math.min(1, t * 6 + 0.15, (1 - t) * 6 + 0.15);
    const [x, y] = [Math.cos(angle) * (side || 1), Math.sin(angle)];
    const k = 1 + s.egg * y;
    outer.push([x * (s.rx * k + w), y * (s.ry + w)]);
    inner.push([x * (s.rx * k - w), y * (s.ry - w)]);
  }
  trace(c, [...outer, ...inner.reverse()]);
  c.fill();
  for (const k of outerCorners(side)) {
    for (let i = 0; i < lashes; i++) {
      const angle = 0.08 - i * 0.34;
      const [x, y] = [Math.cos(angle) * s.rx, Math.sin(angle) * s.ry];
      flick(k, [k * x, y], 0.19 - i * 0.02, -0.1 - i * 0.05, 0.12 - i * 0.015);
    }
  }
}

/** Heights of the inner end, the middle and the outer end above the eye, in half eyes, then the width of the stroke at the three. */
type Brow = readonly [inner: number, middle: number, outer: number, w0: number, w1: number, w2: number];
const BROWS: Partial<Record<EyeFrame, Brow>> = {
  grumpy: [0.6, 1.02, 1.36, 0.2, 0.2, 0.1],
  sad: [1.5, 1.42, 1.02, 0.13, 0.15, 0.06],
  wow: [1.36, 1.62, 1.3, 0.07, 0.12, 0.05],
};
/** Over one eye alone both ends are outer ones, and the middle is where two brows would meet. */
const BROWS_ALONE: typeof BROWS = {
  grumpy: [1.36, 0.62, 1.36, 0.1, 0.24, 0.1],
  sad: [1.06, 1.86, 1.06, 0.07, 0.16, 0.07],
  wow: [1.3, 1.78, 1.3, 0.05, 0.13, 0.05],
};
const BOLD: Brow = [1.18, 1.52, 1.5, 0.13, 0.15, 0.06];
const WORRIED: Brow = [1.6, 1.56, 1.28, 0.1, 0.12, 0.05];

function wrinklesAndBrows(c: Canvas2d, s: Shape, side: Side, { skin, chalk }: EyeArt, frame: EyeFrame): void {
  const calm = frame === 'open';
  const far = side || 1;
  c.fillStyle = css(shade(skin, -0.45), 0.75);
  if (s.crease && calm) {
    brush(c, [-far * s.rx * 0.8, -s.ry * 0.92, 0, -s.ry * 1.4, far * s.rx * 0.98, -s.ry * 0.62], 0.03, 0.07, 0.03);
  }
  if (s.bag && calm) {
    brush(c, [-s.rx * 0.6, s.ry * 1.17, 0, s.ry * 1.42, s.rx * 0.6, s.ry * 1.17], 0.03, 0.07, 0.03);
  }
  const chosen = s.brow ? BOLD : s.worry ? WORRIED : undefined;
  const brow = s.brow === false ? undefined : ((side ? BROWS : BROWS_ALONE)[frame] ?? chosen);
  if (!brow) return;
  const [inner, middle, outer, ...widths] = brow;
  c.fillStyle = frame === 'grumpy' ? css(chalk ?? shade(skin, -0.74)) : css(chalk ?? shade(skin, -0.58), 0.9);
  const from = -far * s.rx * (side ? 0.86 : 1.02);
  const bow = brow === BOLD ? far * 0.12 : 0;
  brush(c, [from, -s.ry * inner, bow, -s.ry * middle, far * s.rx * 1.02, -s.ry * outer], ...widths);
}

/** How a mood bends the eye the artist has chosen. */
function moodShape(kind: string, own: Partial<EyeShape> | undefined, frame: EyeFrame): Shape {
  const base = EYES[kind];
  if (!base) throw new Error(`Unknown eye "${kind}"`);
  const s = { lid: 0, tilt: 0, arch: 0.1, low: 0, look: [0, 0], ...base, ...own } as Shape;
  if (s.bead) return s;
  if (frame === 'grumpy') return { ...s, lid: 0.38, tilt: -0.44, arch: 0.02, low: 0 };
  if (frame === 'sad')
    return { ...s, lid: Math.max(0.2, s.lid * 0.8), tilt: 0.42, arch: 0.05, low: 0, look: [0, 0.12] };
  if (frame === 'wow') return { ...s, lid: 0, low: 0, rx: s.rx * 1.05, ry: Math.min(0.64, s.ry * 1.1), look: [0, 0] };
  return { ...s, arch: s.arch * (1 - s.lid * 0.8) };
}

export function drawEye(c: Canvas2d, w: number, h: number, wanted: EyeFrame, side: Side, art: EyeArt): void {
  const base = moodShape(art.kind, art.shape, 'open');
  const frame = wanted === 'open' && base.shut ? base.shut : wanted;
  const s = moodShape(art.kind, art.shape, frame);
  const { ink, skin } = art;
  const lash = shade(ink, -0.25);
  const lashes = s.lash ?? 1;
  c.translate(w / 2, h / 2);
  c.scale(w / 2, h / 2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (frame === 'happy' || frame === 'closed') {
    c.fillStyle = css(s.led ? art.glow : (art.chalk ?? lash));
    closedLine(c, s.led ? { ...s, rx: 0.42 } : s, side, frame, lashes > 0);
    return;
  }
  if (s.led) {
    ledEye(c, s, art.glow, frame);
    return;
  }
  if (s.button) {
    buttonEye(c, s, ink, art.iris ?? art.glow);
    wrinklesAndBrows(c, s, side, art, frame);
    return;
  }
  c.save();
  eyeball(c, s.rx, s.ry, s.egg);
  c.clip();
  if (s.iris) irisEye(c, s, ink, art.iris ?? art.glow, frame === 'wow');
  else berryEye(c, s, ink, frame === 'grumpy' ? mix(art.glow, ink, 0.45) : art.glow);
  if (!s.bead) {
    // shadow cast by the upper lid
    const top = -s.ry + 2 * s.ry * s.lid;
    const shadow = c.createLinearGradient(0, top, 0, top + 0.34);
    shadow.addColorStop(0, css(shade(ink, -0.6), s.white ? 0.3 : 0.55));
    shadow.addColorStop(1, css(ink, 0));
    c.fillStyle = shadow;
    c.fillRect(-1, top - 0.2, 2, 0.56);
  }
  c.restore();
  highlights(c, s, frame);
  if (!s.bead) lidAndLashes(c, s, side, skin, lash, frame === 'grumpy' ? 0 : lashes);
  if (s.low) {
    // cheeks push the lower lid up: a smile in the eyes
    c.fillStyle = css(skin);
    c.save();
    eyeball(c, s.rx, s.ry, s.egg, 0.04);
    c.clip();
    ellipse(c, 0, s.ry * (1.62 - s.low), s.rx * 1.5, s.ry * 0.72);
    c.fill();
    c.restore();
    c.fillStyle = css(shade(skin, -0.45), 0.7);
    const y = s.ry * (0.9 - s.low);
    brush(c, [-s.rx * 0.72, y + 0.09, 0, y - 0.03, s.rx * 0.72, y + 0.09], 0.03, 0.055, 0.03);
  }
  wrinklesAndBrows(c, s, side, art, frame);
}
