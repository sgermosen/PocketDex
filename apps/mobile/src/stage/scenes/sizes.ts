import type { SizeClass } from '@game/core';
import type { StageCreature } from '../../contracts/stage.ts';

/** On a small stage every hero is about one metre tall, but a tiny friend stays tiny and a big one big. */
const SIZES: Record<SizeClass, number> = { tiny: 0.8, normal: 1, big: 1.2 };
export const stageHeight = (creature: StageCreature): number => SIZES[creature.size ?? 'normal'];
