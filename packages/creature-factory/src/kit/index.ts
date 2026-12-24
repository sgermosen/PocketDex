import { byName } from '../look/arguments.ts';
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
  ['Arms, feet, wings and fins', byName(limbs)],
  ['Legs and other ways to get around', byName(legs)],
  ['Ears and antennas', byName(ears)],
  ['Noses, horns, tails and shells', byName(animals)],
  ['Hair and fur', byName(hair)],
  ['Hats', byName(hats)],
  ['Worn on the head', byName(headgear)],
  ['Worn on the body', byName(wear)],
  ['Clothes', byName(clothes)],
  ['Leaves, drops and food', byName(nature)],
  ['Plants', byName(plants)],
  ['Sky, water and fire', byName(sky)],
  ['Little things', byName(things)],
  ['Tools and parts of machines', byName(tools)],
  ['Parts of buildings', byName(buildings)],
];

/** Named accessories a writer can drop on any body with {"use": name, ...}. */
export const KIT: Record<string, KitPart> = Object.assign({}, ...DRAWERS.map(([, parts]) => parts));

export function buildKitPart(spec: PartSpec, fit: Fit): PartSpec {
  const part = KIT[spec.use ?? ''];
  if (!part) throw new Error(`Unknown kit part "${spec.use}"`);
  return part.build(spec, fit);
}
