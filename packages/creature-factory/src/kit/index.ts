import type { PartSpec } from '../look/types.ts';
import * as animals from './animals.ts';
import * as buildings from './buildings.ts';
import * as clothes from './clothes.ts';
import * as ears from './ears.ts';
import type { Fit } from './fit.ts';
import * as hair from './hair.ts';
import * as hats from './hats.ts';
import * as headgear from './headgear.ts';
import * as legs from './legs.ts';
import * as limbs from './limbs.ts';
import * as nature from './nature.ts';
import type { KitPart } from './part.ts';
import * as plants from './plants.ts';
import * as sky from './sky.ts';
import * as things from './things.ts';
import * as tools from './tools.ts';
import * as wear from './wear.ts';

/** The toy box by drawer, for the reference. */
export const DRAWERS: [title: string, parts: Record<string, KitPart>][] = [
  ['Arms, feet, wings and fins', limbs],
  ['Legs and other ways to get around', legs],
  ['Ears and antennas', ears],
  ['Noses, horns, tails and shells', animals],
  ['Hair and fur', hair],
  ['Hats', hats],
  ['Worn on the head', headgear],
  ['Worn on the body', wear],
  ['Clothes', clothes],
  ['Leaves, drops and food', nature],
  ['Plants', plants],
  ['Sky, water and fire', sky],
  ['Little things', things],
  ['Tools and parts of machines', tools],
  ['Parts of buildings', buildings],
];

/** Named accessories a writer can drop on any body with {"use": name, ...}. */
export const KIT: Record<string, KitPart> = Object.assign({}, ...DRAWERS.map(([, parts]) => parts));

export function buildKitPart(spec: PartSpec, fit: Fit): PartSpec {
  const part = KIT[spec.use ?? ''];
  if (!part) throw new Error(`Unknown kit part "${spec.use}"`);
  return part.build(spec, fit);
}
