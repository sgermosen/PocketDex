/** Proportions of the three sizes of keepers. The figure without hair is one unit high; children have big heads. */
import type { AvatarLook, BodySize } from '@game/core';
import type { V3 } from '../math.ts';

export interface Build {
  /** Metres in a real room. */
  metres: number;
  /** Radius of the head. */
  head: number;
  /** Heights of the middle of the head, the eyes, the neck, the arms and the hips. */
  face: number;
  eyes: number;
  neck: number;
  arms: number;
  hip: number;
  /** Half widths at shoulders and legs. */
  shoulder: number;
  stance: number;
  /** Length of an arm and thickness of limbs. */
  arm: number;
  limb: number;
  hand: V3;
  /** Height of the hips when it sits on the ground. */
  seat: number;
  /** Radius and axle of the big wheels; wheels = it sits in a wheelchair. */
  wheel: number;
  axle: number;
  wheels: boolean;
}

const HEADS: Record<BodySize, number> = { small: 0.232, medium: 0.205, tall: 0.178 };
const METRES: Record<BodySize, number> = { small: 1.08, medium: 1.35, tall: 1.62 };

export function buildOf({ body, aid }: Pick<AvatarLook, 'body' | 'aid'>): Build {
  const head = HEADS[body];
  const face = 1 - head;
  const neck = face - head * 0.9;
  const hip = neck * 0.45;
  const shoulder = 0.088 + neck * 0.066;
  const arms = neck - 0.052;
  const arm = (neck - hip) * 0.92;
  return {
    metres: METRES[body],
    head,
    face,
    eyes: face - head * 0.16,
    neck,
    arms,
    hip,
    shoulder,
    stance: 0.056,
    arm,
    limb: 0.041,
    hand: [-shoulder - 0.012, arms - arm, 0.012],
    seat: 0.085,
    wheel: 0.17,
    axle: -0.02,
    wheels: aid === 'wheelchair',
  };
}
