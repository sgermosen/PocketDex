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

/** The toy box: named accessories a writer can drop on any body with {"use": name, ...}. */
export const KIT: Record<string, KitPart> = {
  ...limbs,
  ...legs,
  ...ears,
  ...animals,
  ...hair,
  ...hats,
  ...headgear,
  ...wear,
  ...clothes,
  ...nature,
  ...plants,
  ...sky,
  ...things,
  ...tools,
  ...buildings,
};

export function buildKitPart(spec: PartSpec, fit: Fit): PartSpec {
  const part = KIT[spec.use ?? ''];
  if (!part) throw new Error(`Unknown kit part "${spec.use}"`);
  return part.build(spec, fit);
}
