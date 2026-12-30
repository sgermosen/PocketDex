/** What a ribbon of the wardrobe looks like while a finger draws it. Pure. */
import type { CosmeticDef } from '@game/core';
import { mix } from '../ui/theme/colour-math.ts';

export type Spark = 'star' | 'note' | 'ember' | 'heart';
export interface RibbonLook {
  /** Satin, and the light on its edge. */
  colour: string;
  shine: string;
  /** The other side, when a darker one would not do. */
  back?: string;
  /** Strips side by side instead of one colour. */
  tints?: readonly string[];
  spark: Spark;
  sparkColour: string;
  /** Compared with the usual number of sparks. */
  many: number;
}

type Own = Partial<Omit<RibbonLook, 'colour' | 'shine'>> & { gleam?: string };
const OWN: Record<string, ((light: string, main: string, all: readonly string[]) => Own) | undefined> = {
  plain: () => ({}),
  // darker gold is brown, warmer gold is still gold
  gold: (_, main) => ({
    many: 2,
    sparkColour: '#fff0a8',
    gleam: mix(main, '#ffd84a', 0.6),
    back: mix(main, '#ff9f1a', 0.45),
  }),
  notes: (_, main) => ({ spark: 'note', sparkColour: mix(main, '#3d2a7a', 0.25) }),
  embers: () => ({ spark: 'ember', sparkColour: '#ffb13d', many: 1.3 }),
  hearts: () => ({ spark: 'heart', sparkColour: '#ff5d86' }),
  rainbow: (_light, _main, all) => ({ tints: all }),
};
const SPARK = '#fffdf2';

/** Whatever this version of the app does not know is a plain ribbon in its colours. undefined = nothing was chosen. */
export function ribbonLook(style: CosmeticDef['style'] | undefined): RibbonLook | undefined {
  const [light, main = light] = style?.colors ?? [];
  if (!light || !main) return undefined;
  const { gleam = main, ...own } = OWN[style?.fx ?? '']?.(light, main, style!.colors!) ?? {};
  return {
    colour: own.tints ? light : gleam,
    shine: own.tints ? '#ffffff' : light,
    spark: 'star',
    sparkColour: SPARK,
    many: 1,
    ...own,
  };
}
/** The two colours in which the ribbon flies to a friend. */
export const ribbonTint = ({ colour, shine, tints }: RibbonLook): [string, string] =>
  tints ? [tints[0]!, tints.at(-1)!] : [colour, shine];
export const KNOWN_RIBBONS: readonly string[] = Object.keys(OWN);
