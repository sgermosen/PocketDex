/** The keeper: a small vinyl figure that looks like the child who plays. Built on the phone from the choices in the wardrobe. */
import type { AvatarLook } from '@game/core';
import { SKIN_TONES } from '@game/core';
import type { GlbDocument } from '@game/glb';
import type { KeeperLook } from '../../contracts/stage.ts';
import type { Modeller, Placed } from '../clay/kit.ts';
import { blend, modeller, toLinear } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { smooth } from '../math.ts';
import type { Build } from './build.ts';
import { buildOf } from './build.ts';
import { addClothes } from './clothes.ts';
import { addHair, onHead } from './hair.ts';
import { HATS, hatStand } from './hats.ts';
import { clipsOf, J, skeletonOf } from './moves.ts';
import { addAid, addPack, addRibbon, LANTERNS, lampStand } from './things.ts';

/** Big eyes, far apart and low in the face: that is what makes a face young. */
const EYE = { aside: 26, up: -9 };

function addFace(kit: Modeller, b: Build, look: AvatarLook): void {
  const h = b.head;
  const skin = SKIN_TONES[look.skin];
  const dark = Math.max(...toLinear(skin)) < 0.13;
  const warm = blend(skin, '#e2593f', 0.32);
  const flesh: Placed = {
    joint: J.head,
    shade: 0.16,
    color: (at) => {
      // rosy cheeks are painted on, not glued
      let light = toLinear(skin);
      for (const side of [-1, 1]) {
        const [x, y, z] = onHead(b, side * 43, -26);
        const near = 1 - smooth(h * 0.08, h * 0.32, Math.hypot(at[0] - x, at[1] - y, at[2] - z));
        light = [0, 1, 2].map((i) => light[i]! + (warm[i]! - light[i]!) * near * 0.62) as V3;
      }
      return light;
    },
  };
  const outline = Array.from({ length: 31 }, (_, i): [number, number] => {
    const [, y, z] = onHead(b, 0, i * 6 - 90);
    return [z / 0.97, y];
  });
  kit.lathe(outline, { ...flesh, scale: [1.03, 1, 0.97] }, 44);
  for (const side of [-1, 1]) {
    kit.ball(
      [h * 0.13, h * 0.2, h * 0.12],
      { ...flesh, color: warm, at: [side * h * 1.02, b.face - h * 0.08, -h * 0.02], turn: [0, side * 18, 0] },
      10,
    );
    const eye = onHead(b, side * EYE.aside, EYE.up, 0.985);
    const turn: V3 = [6, side * EYE.aside, 0];
    // on dark skin a light rim keeps the eyes readable
    if (dark)
      kit.ball(
        [h * 0.17, h * 0.235, h * 0.045],
        {
          at: onHead(b, side * EYE.aside, EYE.up, 0.982),
          turn,
          color: blend(skin, '#ffffff', 0.42),
          joint: J.eyes,
          shade: 0,
        },
        14,
      );
    kit.ball(
      [h * 0.145, h * 0.21, h * 0.055],
      { at: eye, turn, color: '#2b1a22', finish: 'gloss', joint: J.eyes, shade: 0 },
      14,
    );
    kit.ball(
      [h * 0.058, h * 0.07, h * 0.026],
      {
        at: onHead(b, side * EYE.aside + 3.4, EYE.up + 6.5, 1.034),
        turn,
        color: '#ffffff',
        finish: 'gloss',
        joint: J.eyes,
        shade: 0,
      },
      8,
    );
    kit.ball(
      [h * 0.028, h * 0.032, h * 0.014],
      {
        at: onHead(b, side * EYE.aside - 3.8, EYE.up - 7, 1.036),
        turn,
        color: '#ffffff',
        finish: 'gloss',
        joint: J.eyes,
        shade: 0,
      },
      6,
    );
    const brow = [-1, 0, 1].map(
      (k): V3 => onHead(b, side * EYE.aside + k * 8, EYE.up + 24 + (k === 0 ? 2.6 : 0), 1.005),
    );
    kit.tube(brow, h * 0.024, { color: blend(skin, '#2b1a16', 0.72), joint: J.head, shade: 0 }, 6);
  }
  kit.ball(
    [h * 0.085, h * 0.07, h * 0.075],
    { ...flesh, color: blend(skin, '#e2593f', 0.14), at: onHead(b, 0, -16, 1) },
    10,
  );
  const smile = Array.from({ length: 9 }, (_, i): V3 => {
    const t = i / 4 - 1;
    return onHead(b, t * 12.5, -33 + t * t * 6, 1.008);
  });
  kit.tube(
    smile,
    (t) => h * (0.016 + 0.018 * Math.sin(t * Math.PI)),
    { color: dark ? '#e58a80' : '#8e2f33', joint: J.head, shade: 0 },
    6,
  );
}

/** Slots whose things are models. */
export type Worn = 'hat' | 'outfit' | 'pack' | 'lantern';

export interface Wardrobe extends KeeperLook {
  /** Colours of the ribbon on the lantern. */
  ribbon?: readonly [string, string] | undefined;
  /** Slots that are filled with a model from the asset factory instead: the figure leaves room for them. */
  ready?: ReadonlySet<Worn>;
}

export function keeperFigure({ avatar, equipped, ribbon, ready }: Wardrobe): GlbDocument {
  const b = buildOf(avatar);
  const kit = modeller();
  addFace(kit, b, avatar);
  addHair(
    kit,
    b,
    avatar,
    equipped.hat !== undefined &&
      equipped.hat !== 'hat-kind-mask' &&
      equipped.hat !== 'hat-flower' &&
      equipped.hat !== 'hat-leaf-wreath',
  );
  addClothes(kit, b, avatar, equipped.outfit);
  addAid(kit, b, avatar);
  if (equipped.hat && !ready?.has('hat')) HATS[equipped.hat]?.(hatStand(kit, hatPlace(b), b.head, J.head));
  if (equipped.pack && !ready?.has('pack')) addPack(kit, b, equipped.pack);
  const lamp = lampStand(kit, b);
  if (!ready?.has('lantern')) (LANTERNS[equipped.lantern ?? ''] ?? LANTERNS['lantern-classic']!)(lamp);
  addRibbon(lamp, ribbon ?? ['#eef4ff', '#9fb7d9']);
  return kit.figure('keeper', skeletonOf(b), clipsOf(b));
}
/** Where a brim rests. */
export const hatPlace = (b: Build): V3 => [0, b.face + b.head * 0.44, -b.head * 0.1];
