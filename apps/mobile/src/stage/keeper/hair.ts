/** Thirteen ways to wear hair. Everything is made of soft lumps, like hair on a vinyl toy. */
import type { AvatarLook, HairStyle } from '@game/core';
import { HAIR_COLORS } from '@game/core';
import type { Modeller, Placed, Tint } from '../clay/kit.ts';
import { blend, curve, toLinear } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { seeded, smooth } from '../math.ts';
import type { Build } from './build.ts';
import { J } from './moves.ts';

const RAD = Math.PI / 180;

/** A child's face is a little fuller below: factor for the radius at an elevation. */
export const cheeky = (elevation: number): number => 1 + 0.075 * Math.max(0, -Math.sin(elevation * RAD * 2));
/** Point on the head. azimuth 0 = nose, 90 = left ear; out = how far above the skin, 1 = on it. */
export const onHead = (b: Build, azimuth: number, elevation: number, out = 1): V3 => {
  const [a, e] = [azimuth * RAD, elevation * RAD];
  const r = b.head * out * cheeky(elevation);
  return [Math.sin(a) * Math.cos(e) * r * 1.03, b.face + Math.sin(e) * r * 0.98, Math.cos(a) * Math.cos(e) * r * 0.97];
};

export function addHair(kit: Modeller, b: Build, look: AvatarLook, underHat: boolean): void {
  const main = toLinear(HAIR_COLORS[look.hairColor]);
  const style = look.hair;
  const h = b.head;
  /** Light strands of its own colour: a little white in it would turn black hair grey. */
  const strands: Tint = ([x, y, z]) => {
    const light = 0.1 + 0.45 * smooth(0.2, 1, (y - b.face) / h) + 0.15 * Math.sin(Math.atan2(x, z) * 26 + y * 9);
    const lit = (v: number): number => v + v * (1 - v) * light;
    return [lit(main[0]), lit(main[1]), lit(main[2])];
  };
  const hair: Placed = { color: strands, joint: J.head, shade: 0.3 };
  // a hat presses the hair down
  const flat = underHat ? 0.86 : 1;
  const lump = (at: V3, size: V3, turn: V3 = [0, 0, 0], detail = 12): void =>
    void kit.ball(size, { ...hair, at, turn }, detail);
  const cap = (grow = 1.07, back = 0.17, up = 0.1): void =>
    lump(
      [0, b.face + h * up * flat, -h * back],
      [h * grow * 1.03, h * grow * 0.98 * flat, h * grow * 0.98],
      [0, 0, 0],
      20,
    );
  const fringe = (low: number, count = 5, width = 0.3): void => {
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1) - 0.5) * 104;
      lump(
        onHead(b, a, low + 6 * Math.cos(a * RAD * 1.4), 0.97),
        [h * width, h * 0.2, h * 0.17],
        [0, a, (i % 2 ? 1 : -1) * 13 + a * 0.12],
        9,
      );
    }
  };
  const sides = (length: number, width = 0.26): void => {
    for (const side of [-1, 1])
      lump(
        [side * h * 0.93, b.face - h * length * 0.4, -h * 0.12],
        [h * width, h * length * 0.72, h * 0.42],
        [0, side * 12, side * -4],
        12,
      );
  };
  const back = (length: number, width = 0.86): void =>
    lump([0, b.face - h * length * 0.42, -h * 0.55], [h * width, h * length * 0.85, h * 0.46], [6, 0, 0], 16);
  const tie = (at: V3, size: number): void =>
    void kit.ball([size, size * 0.55, size], { at, color: look.color, joint: J.head, finish: 'gloss' }, 9);
  const rope = (points: V3[], radius: (t: number) => number): void => void kit.tube(curve(points, 5), radius, hair, 10);

  const styles: Record<HairStyle, () => void> = {
    bald: () => {},
    buzz: () => cap(1.022, 0.09, 0.09),
    short: () => {
      cap();
      fringe(40);
      lump([h * 0.3, b.face + h * 1.05 * flat, -h * 0.05], [h * 0.42, h * 0.17, h * 0.4], [0, 20, -14], 10);
    },
    bob: () => {
      cap(1.09);
      fringe(37, 6);
      sides(1.12, 0.3);
      back(1.05, 0.95);
    },
    long: () => {
      cap(1.09);
      fringe(40, 4, 0.36);
      sides(1.9);
      back(2.05, 0.9);
    },
    ponytail: () => {
      cap();
      fringe(40, 4, 0.36);
      // on one side, as in the drawing: at the back nobody would see it who looks at their own face
      const root = onHead(b, 122, underHat ? -8 : 38, 1.1);
      tie(root, h * 0.2);
      rope(
        [
          root,
          [root[0] + h * 0.44, root[1] + h * 0.14, root[2] - h * 0.1],
          [root[0] + h * 0.66, root[1] - h * 0.62, root[2] - h * 0.02],
          [root[0] + h * 0.42, root[1] - h * 1.42, root[2] + h * 0.16],
        ],
        (t) =>
          h * (0.12 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.12)) + 0.02 * (1 - t)) * Math.min(1, (1.05 - t) * 6),
      );
    },
    braids: () => {
      cap();
      fringe(41, 4, 0.36);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const y = b.face - h * (0.32 + i * 0.27);
          lump(
            [side * h * (1.02 - i * 0.015), y, h * (0.02 + i * 0.035)],
            [h * (0.2 - i * 0.012), h * 0.18, h * (0.19 - i * 0.012)],
            [0, 0, side * (i % 2 ? 20 : -20)],
            8,
          );
        }
        tie([side * h * 0.93, b.face - h * 1.92, h * 0.24], h * 0.13);
        lump([side * h * 0.93, b.face - h * 2.08, h * 0.25], [h * 0.12, h * 0.17, h * 0.11], [0, 0, 0], 8);
      }
    },
    curly: () => {
      cap(1.02);
      const dice = seeded('curls');
      for (let i = 0; i < 46; i++) {
        const y = 1 - (i / 45) * 1.35;
        const angle = i * 2.39996;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const [x, z] = [Math.sin(angle) * r, Math.cos(angle) * r];
        if (z > 0.3 && y < 0.55) continue;
        const s = h * (0.2 + dice() * 0.07);
        lump([x * h * 1.02, b.face + h * (0.08 + y * 0.96) * flat, z * h - h * 0.08], [s, s, s], [0, 0, 0], 8);
      }
    },
    afro: () => {
      const dice = seeded('afro');
      lump([0, b.face + h * 0.34 * flat, -h * 0.3], [h * 1.38, h * 1.3 * flat, h * 1.18], [0, 0, 0], 22);
      for (let i = 0; i < 40; i++) {
        const y = 1 - (i / 39) * 1.45;
        const angle = i * 2.39996;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const [x, z] = [Math.sin(angle) * r, Math.cos(angle) * r];
        if (z > 0.45 && y < 0.35) continue;
        const s = h * (0.24 + dice() * 0.06);
        lump([x * h * 1.27, b.face + h * (0.34 + y * 1.18) * flat, z * h * 1.06 - h * 0.3], [s, s, s], [0, 0, 0], 7);
      }
    },
    puffs: () => {
      cap(1.035, 0.1);
      const dice = seeded('puffs');
      for (const side of [-1, 1]) {
        const at: V3 = [side * h * 0.86, b.face + h * 0.86 * flat, -h * 0.2];
        tie([side * h * 0.66, b.face + h * 0.66 * flat, -h * 0.16], h * 0.2);
        for (let i = 0; i < 9; i++) {
          const s = h * (0.27 + dice() * 0.05);
          const angle = i * 2.39996;
          const y = 1 - (i / 8) * 2;
          const r = Math.sqrt(1 - y * y);
          lump(
            [at[0] + Math.sin(angle) * r * h * 0.19, at[1] + y * h * 0.19, at[2] + Math.cos(angle) * r * h * 0.19],
            [s, s, s],
            [0, 0, 0],
            8,
          );
        }
      }
    },
    waves: () => {
      cap(1.09);
      fringe(41, 4, 0.36);
      for (let i = 0; i < 11; i++) {
        const a = 62 + (i / 10) * 236;
        const [x, , z] = onHead(b, a, 0, 1.02);
        const wave = (k: number): number => 1 + (k % 2 ? 0.08 : -0.05);
        rope(
          [0.45, 0.05, -0.35, -0.75, -1.15].map((y, k): V3 => [x * wave(k), b.face + h * y, z * wave(k)]),
          (t) => h * (0.2 + 0.05 * Math.sin(t * Math.PI * 3)) * (1 - 0.3 * t * t),
        );
      }
    },
    bun: () => {
      cap(1.05, 0.12);
      fringe(43, 4, 0.36);
      if (underHat) {
        lump([0, b.face - h * 0.1, -h * 1.12], [h * 0.36, h * 0.33, h * 0.33]);
        return;
      }
      tie([0, b.face + h * 1.05, -h * 0.28], h * 0.28);
      lump([0, b.face + h * 1.3, -h * 0.3], [h * 0.42, h * 0.38, h * 0.42], [0, 0, 0], 14);
    },
    headscarf: () => {
      const cloth: Placed = {
        color: ([x, y, z]) => blend(look.color, '#ffffff', 0.12 + 0.07 * Math.sin(Math.atan2(x, z) * 9 + y * 34)),
        joint: J.head,
        finish: 'cloth',
        shade: 0.35,
      };
      kit.ball([h * 1.12, h * 1.09 * flat, h * 1.08], { ...cloth, at: [0, b.face + h * 0.07 * flat, -h * 0.17] }, 22);
      kit.ball(
        [h * 0.98, h * 0.42, h * 0.86],
        { ...cloth, at: [0, b.neck + h * 0.02, -h * 0.04], turn: [10, 0, 0] },
        16,
      );
      kit.ball(
        [h * 0.5, h * 0.62, h * 0.24],
        { ...cloth, at: [h * 0.24, b.neck - h * 0.42, h * 0.52], turn: [-16, 12, 10] },
        12,
      );
    },
  };
  styles[style]();
}
