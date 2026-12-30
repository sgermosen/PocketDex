/** Everything to wear and to hold as a drawing: shown until there is a rendered picture. */
import type { CosmeticDef } from '@game/core';
import { slotIcons } from './clothes.ts';
import type { Drawing } from './draw.ts';

export const cosmeticDrawing = ({ slot }: Pick<CosmeticDef, 'slot' | 'style'>): Drawing => slotIcons[`slot-${slot}`];
