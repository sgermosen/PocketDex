/** The three doors of the garden: Nana's market stall, the wardrobe and the frame for pictures. Metres, fronts look to +z. */
import type { V3 } from '../math.ts';
import { mix, seeded } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, curve, modeller, soften } from './kit.ts';

const WOOD = '#b97745';
const WOOD_DARK = '#8a4f33';
const CREAM = '#fff3df';
const BRASS = '#e7b55c';
const PATCHES = ['#e4574c', '#ffd166', '#6cc0b5', '#fff3df', '#8f7fd6', '#ff9fb0'] as const;
const planks = ([x, y]: V3): V3 => blend(WOOD, WOOD_DARK, 0.28 + 0.24 * Math.sin(x * 21 + Math.sin(y * 5) * 1.4) * Math.sin(y * 3 + 1));

/** A sewing button that lies flat; its four holes are dark dots. */
function button(kit: Modeller, at: V3, radius: number, color: string, turn: V3 = [0, 0, 0]): void {
  kit.ball([radius, radius * 0.26, radius], { at, turn, color, finish: 'gloss', shade: 0 }, 14);
}

/** Nana's stall: striped roof, a counter with a patchwork cloth, jars full of buttons, and a big button as a sign. 2.4 m tall. */
export function stall(accent: string): Modeller {
  const kit = modeller();
  const dice = seeded('stall');
  kit.box([1.9, 0.84, 0.7], 0.05, { color: planks, finish: 'gloss', shade: 0.35 }, 3);
  kit.box([2.06, 0.07, 0.86], 0.03, { at: [0, 0.84, 0.02], color: '#d99a62', finish: 'gloss' }, 3);
  // cloth over the front: patches that hang down in a wavy hem
  for (let column = 0; column < 7; column++) {
    for (let row = 0; row < 2; row++) {
      const color = PATCHES[(column * 2 + row * 3) % PATCHES.length]!;
      kit.box([0.262, 0.262, 0.03], 0.012, { at: [(column - 3) * 0.264, 0.65 - row * 0.264 - (column % 2) * 0.02, 0.365], color, finish: 'cloth', shade: 0.15 }, 2);
    }
  }
  for (const [x, z] of [[-0.94, 0.3], [0.94, 0.3], [-0.94, -0.32], [0.94, -0.32]] as const) kit.tube([[x, 0, z], [x, z > 0 ? 1.95 : 2.2, z]], 0.045, { color: WOOD, finish: 'gloss' }, 10);
  // roof of eight stripes, each with a round flap at the front
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const x = (i - (stripes - 1) / 2) * 0.27;
    const color = i % 2 ? CREAM : accent;
    kit.box([0.272, 0.045, 1.12], 0.018, { at: [x, 2.07, -0.02], turn: [17, 0, 0], color, finish: 'cloth', shade: 0.05 }, 2);
    kit.ball([0.135, 0.13, 0.03], { at: [x, 1.9, 0.53], turn: [8, 0, 0], color, finish: 'cloth', shade: 0.2 }, 14);
  }
  // jars of buttons, a heap of wool, a cup cake
  for (const [i, x] of [-0.72, -0.36, 0.42].entries()) {
    kit.lathe(soften([[0.13, 0], [0.15, 0.02], [0.15, 0.22], [0.11, 0.27], [0.11, 0.3], [0, 0.3]]), { at: [x, 0.91, 0.1], color: blend('#cfe9f2', PATCHES[i]!, 0.12), finish: 'gloss', shade: 0 }, 20);
    kit.lathe(soften([[0.13, 0], [0.13, 0.05], [0, 0.07]]), { at: [x, 1.2, 0.1], color: PATCHES[(i + 1) % 6]!, finish: 'gloss' }, 18);
    for (let b = 0; b < 9; b++) button(kit, [x + Math.sin(b * 2.4) * 0.135, 0.95 + b * 0.022, 0.1 + Math.cos(b * 2.4) * 0.135], 0.042, PATCHES[Math.floor(dice() * 6)]!, [80, b * 137.5, 0]);
  }
  kit.ball([0.13, 0.12, 0.13], { at: [0.03, 1.02, 0.14], color: ([, y]) => blend('#ff9fb0', '#e4574c', 0.5 + 0.5 * Math.sin(y * 120)), finish: 'cloth' }, 16);
  kit.lathe(soften([[0.07, 0], [0.1, 0.11], [0, 0.11]]), { at: [0.76, 0.91, 0.12], color: '#8f7fd6' }, 16);
  kit.ball([0.11, 0.09, 0.11], { at: [0.76, 1.06, 0.12], color: CREAM }, 12);
  kit.ball(0.03, { at: [0.76, 1.15, 0.12], color: '#e4574c', finish: 'gloss' }, 8);
  // the sign: a button as big as a plate
  button(kit, [0, 2.47, 0.36], 0.24, accent, [86, 0, 0]);
  kit.tube(Array.from({ length: 33 }, (_, i): V3 => [Math.sin((i / 32) * Math.PI * 2) * 0.185, 2.47 + Math.cos((i / 32) * Math.PI * 2) * 0.185, 0.41]), 0.018, { color: CREAM, finish: 'gloss', shade: 0 }, 6);
  for (const [x, y] of [[-0.05, 0.05], [0.05, 0.05], [-0.05, -0.05], [0.05, -0.05]] as const) kit.ball([0.026, 0.026, 0.014], { at: [x, 2.47 + y, 0.425], color: '#5a2a3c', shade: 0 }, 8);
  return kit;
}

/** An old wardrobe with one door open: coats, a scarf and hats look out. 2.2 m tall. */
export function wardrobe(accent: string): Modeller {
  const kit = modeller();
  const [wide, tall, deep] = [1.3, 1.82, 0.62];
  for (const [x, z] of [[-0.52, 0.2], [0.52, 0.2], [-0.52, -0.2], [0.52, -0.2]] as const) kit.ball([0.08, 0.09, 0.08], { at: [x, 0.07, z], color: BRASS, finish: 'metal' }, 10);
  const wall = { color: planks, finish: 'gloss' as const, shade: 0.3 };
  kit.box([wide, 0.08, deep], 0.03, { at: [0, 0.13, 0], ...wall }, 2);
  for (const side of [-1, 1]) kit.box([0.07, tall, deep], 0.03, { at: [side * (wide / 2 - 0.035), 0.16, 0], ...wall }, 2);
  kit.box([wide, tall, 0.05], 0.02, { at: [0, 0.16, -deep / 2 + 0.03], color: '#6b4a63', shade: 0.4 }, 2);
  kit.box([wide * 1.1, 0.12, deep * 1.14], 0.05, { at: [0, 0.16 + tall, 0], color: '#d99a62', finish: 'gloss' }, 3);
  // closed door with an oval mirror
  kit.box([0.62, tall - 0.06, 0.05], 0.022, { at: [-0.32, 0.18, deep / 2], color: planks, finish: 'gloss', shade: 0.25 }, 2);
  kit.ball([0.2, 0.42, 0.02], { at: [-0.32, 1.18, deep / 2 + 0.03], color: BRASS, finish: 'metal' }, 22);
  kit.ball([0.17, 0.385, 0.022], { at: [-0.32, 1.18, deep / 2 + 0.036], color: ([, y]) => blend('#8fc7e8', '#f2fbff', 0.4 + 0.5 * Math.sin(y * 5)), finish: 'gloss', shade: 0 }, 22);
  kit.ball(0.03, { at: [-0.07, 1.02, deep / 2 + 0.05], color: BRASS, finish: 'metal' }, 8);
  // open door
  kit.box([0.05, tall - 0.06, 0.6], 0.022, { at: [0.66, 0.18, deep / 2 + 0.26], turn: [0, 18, 0], color: planks, finish: 'gloss', shade: 0.25 }, 2);
  for (let i = 0; i < 3; i++) kit.ball([0.02, 0.08, 0.08], { at: [0.645 + i * 0.012, 1.45 - i * 0.42, deep / 2 + 0.24], turn: [0, 18, 0], color: [accent, '#ffd166', '#6cc0b5'][i]!, finish: 'gloss' }, 10);
  // rail and clothes
  kit.tube([[-0.02, 1.76, 0], [0.6, 1.76, 0]], 0.02, { color: BRASS, finish: 'metal' }, 8);
  for (const [i, color] of ['#4f8fd6', accent, '#ffd166', '#6cc0b5'].entries()) {
    const x = 0.05 + i * 0.145;
    kit.lathe(soften([[0.155, 0], [0.15, 0.06], [0.115, 0.5], [0.1, 0.72], [0.03, 0.8], [0, 0.8]]), { at: [x, 0.86 - i * 0.03, 0.02], scale: [0.55, 1, 1], color: (at) => blend(color, CREAM, Math.abs(at[1] - 1.04) < 0.035 ? 1 : 0.04), finish: 'cloth', shade: 0.25 }, 18);
    kit.tube(curve([[x, 1.66, 0.02], [x, 1.72, 0.02], [x + 0.03, 1.78, 0.02], [x, 1.8, 0.02]], 3), 0.01, { color: BRASS, finish: 'metal' }, 5);
  }
  // a scarf that hangs out, shoes and boxes
  kit.tube(curve([[0.3, 0.7, 0.24], [0.3, 0.55, 0.36], [0.34, 0.3, 0.4], [0.31, 0.12, 0.42]], 5), 0.05, { scale: [1, 1, 1], color: ([, y]) => blend('#e4574c', CREAM, Math.sin(y * 48) > 0 ? 0.9 : 0), finish: 'cloth' }, 9);
  for (const side of [-1, 1]) kit.ball([0.06, 0.055, 0.1], { at: [0.16 + side * 0.075, 0.26, 0.14], color: '#8f7fd6', finish: 'gloss' }, 10);
  kit.lathe(soften([[0.27, 0], [0.28, 0.02], [0.28, 0.18], [0, 0.18]]), { at: [-0.28, 2.1, 0], color: ([, y]) => blend('#6cc0b5', CREAM, Math.sin(y * 70) > 0.4 ? 1 : 0), finish: 'gloss' }, 28);
  kit.lathe(soften([[0.3, 0], [0.3, 0.05], [0, 0.06]]), { at: [-0.28, 2.28, 0], color: accent, finish: 'gloss' }, 28);
  // sun hat
  kit.lathe(soften([[0.32, 0], [0.33, 0.02], [0.17, 0.05], [0.16, 0.16], [0, 0.2]]), { at: [0.3, 2.1, 0.03], turn: [-6, 0, 8], color: ([x, y, z]) => blend('#f3cf83', '#d9a653', 0.5 + 0.5 * Math.sin(Math.hypot(x - 0.3, z) * 90 + y * 60)), finish: 'cloth' }, 30);
  return kit;
}

/** A golden frame that stands in the grass, and an old camera on three legs that looks at whoever stands in it. */
export function photoSpot(accent: string): Modeller {
  const kit = modeller();
  const [wide, tall, y0] = [1.5, 1.55, 0.18];
  const gold = ([x, y]: V3): V3 => blend('#f0c66f', '#d59a3f', 0.5 + 0.5 * Math.sin((x + y) * 34));
  for (const side of [-1, 1]) {
    kit.box([0.15, tall, 0.1], 0.045, { at: [(side * wide) / 2, y0, 0], color: gold, finish: 'metal', shade: 0.15 }, 3);
    kit.tube([[side * wide * 0.42, 0, 0.26], [side * wide * 0.46, y0 + 0.25, 0]], 0.04, { color: WOOD }, 8);
    kit.tube([[side * wide * 0.42, 0, -0.3], [side * wide * 0.46, y0 + 0.4, 0]], 0.04, { color: WOOD }, 8);
  }
  for (const y of [y0, y0 + tall - 0.1]) kit.box([wide + 0.15, 0.15, 0.1], 0.045, { at: [0, y, 0], color: gold, finish: 'metal', shade: 0.15 }, 3);
  // flowers in the corners
  const dice = seeded('frame');
  for (const [cx, cy] of [[-wide / 2, y0 + tall], [wide / 2, y0 + 0.1], [wide / 2, y0 + tall]] as const) {
    for (let f = 0; f < 4; f++) {
      const [x, y, s] = [cx + (dice() - 0.5) * 0.3, cy + (dice() - 0.5) * 0.26, 0.06 + dice() * 0.035];
      const color = [accent, '#ffd166', '#ffffff', '#ff9fb0'][f]!;
      for (let p = 0; p < 6; p++) kit.ball([s * 0.62, s * 0.62, 0.02], { at: [x + Math.sin(p * 1.047) * s * 0.72, y + Math.cos(p * 1.047) * s * 0.72, 0.09], color, finish: 'gloss' }, 8);
      kit.ball([s * 0.5, s * 0.5, 0.03], { at: [x, y, 0.1], color: f === 1 ? '#e4574c' : '#ffb347', finish: 'gloss' }, 8);
    }
  }
  // the camera
  const [px, pz] = [0.62, 1.35];
  for (let leg = 0; leg < 3; leg++) {
    const a = leg * 2.094 + 0.5;
    kit.tube([[px + Math.sin(a) * 0.27, 0, pz + Math.cos(a) * 0.27], [px, 0.86, pz]], 0.024, { color: WOOD_DARK }, 7);
  }
  const turn: V3 = [0, 196, 0];
  kit.box([0.4, 0.28, 0.24], 0.06, { at: [px, 0.84, pz], turn, color: accent, finish: 'gloss' }, 4);
  kit.box([0.41, 0.09, 0.25], 0.03, { at: [px, 0.93, pz], turn, color: CREAM, finish: 'gloss' }, 3);
  const front = (away: number, y: number, aside = 0): V3 => {
    const a = (196 * Math.PI) / 180;
    return [px + Math.sin(a) * away + Math.cos(a) * aside, y, pz + Math.cos(a) * away - Math.sin(a) * aside];
  };
  kit.tube([front(0.1, 0.98), front(0.2, 0.98)], 0.095, { color: '#3b2f4f', finish: 'gloss' }, 18);
  kit.ball([0.075, 0.075, 0.03], { at: front(0.205, 0.98), turn, color: '#7fc4e6', finish: 'gloss' }, 14);
  kit.ball(0.03, { at: front(0.11, 1.09, 0.13), color: '#ffd166', finish: 'gloss' }, 8);
  return kit.ball([0.05, 0.03, 0.05], { at: front(0, 1.13, -0.1), color: '#e4574c', finish: 'gloss' }, 8);
}

/** A low hedge of round bushes with flowers: the edge of the meadow. */
export function hedge(ground: string, accent: string, radius: number): Modeller {
  const kit = modeller();
  const dice = seeded('hedge');
  const green = '#7fb069';
  const many = Math.round(radius * 5.2);
  for (let i = 0; i < many; i++) {
    const a = ((i + 0.5) / many) * Math.PI * 2;
    // open to the front, where the visitor stands
    if (Math.cos(a) > 0.72) continue;
    const s = mix(0.3, 0.52, dice());
    const d = radius + (dice() - 0.5) * 0.35;
    const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
    kit.ball([s, s * 0.82, s], { at: [x, s * 0.38, z], color: blend(blendHex(green, ground, 0.35), blendHex(green, '#ffffff', 0.28), dice()), finish: 'cloth', shade: 0.5 }, 12);
    if (dice() < 0.55) kit.ball([0.06, 0.045, 0.06], { at: [x - Math.sin(a) * s * 0.75, s * (0.6 + dice() * 0.35), z - Math.cos(a) * s * 0.75], color: [accent, '#ffffff', '#ffd166'][Math.floor(dice() * 3)]!, finish: 'gloss' }, 8);
  }
  return kit;
}
const blendHex = (a: string, b: string, t: number): string => {
  const part = (hex: string, i: number): number => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(mix(part(a, i), part(b, i), t)).toString(16).padStart(2, '0')).join('')}`;
};

/** A dream pot for the time before the real ones are on the phone. grown: 0 = only earth, 1 = a sprout, 2 = in bloom. */
export function dreamPot(grown: 0 | 1 | 2): Modeller {
  const kit = modeller()
    .lathe(soften([[0.24, 0], [0.27, 0.02], [0.35, 0.42], [0.35, 0.44]]), { color: '#6a55b8', finish: 'gloss' }, 32)
    .lathe(soften([[0.36, 0.4], [0.4, 0.43], [0.4, 0.52], [0.36, 0.54], [0.32, 0.5], [0.31, 0.46]]), { color: '#ffd98f', finish: 'gloss', shade: 0.1 }, 32)
    .lathe([[0.32, 0.46], [0, 0.48]], { color: '#5b3a34', finish: 'cloth' }, 20);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    kit.ball([0.035, 0.035, 0.014], { at: [Math.sin(a) * 0.318, 0.24 + (i % 2) * 0.08, Math.cos(a) * 0.318], turn: [0, (a * 180) / Math.PI, 0], color: '#ffd98f', finish: 'gloss' }, 8);
  }
  if (grown === 0) return kit;
  const tall = grown === 1 ? 0.26 : 0.55;
  kit.tube(curve([[0, 0.46, 0], [0.03, 0.46 + tall * 0.5, 0], [0, 0.46 + tall, 0]], 5), 0.022, { color: '#6fae54' }, 8);
  for (const side of [-1, 1]) kit.ball([0.12, 0.018, 0.06], { at: [side * 0.12, 0.5 + tall * 0.62, 0], turn: [0, 0, side * 28], color: '#8ccb66', finish: 'gloss' }, 12);
  if (grown === 2) {
    for (let p = 0; p < 8; p++) kit.ball([0.1, 0.035, 0.07], { at: [Math.sin(p * 0.785) * 0.13, 0.48 + tall, Math.cos(p * 0.785) * 0.13], turn: [0, p * 45 + 90, 16], color: '#ff9fc0', finish: 'gloss' }, 10);
    kit.ball(0.075, { at: [0, 0.52 + tall, 0], color: '#ffd166', finish: 'gloss' }, 12);
  }
  return kit;
}
