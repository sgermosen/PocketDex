/**
 * How the player looks. Creature and prop models are not described here: they are clay recipes in
 * @game/content/looks that the creature factory turns into GLB files at build time.
 */

export const BODY_SIZES = ['small', 'medium', 'tall'] as const;
export type BodySize = (typeof BODY_SIZES)[number];

/** Skin tones from light to deep, plus their hex values for swatches. */
export const SKIN_TONES = {
  s1: '#fbe0cf',
  s2: '#f3c9a8',
  s3: '#e0a981',
  s4: '#c98a5f',
  s5: '#a66a43',
  s6: '#7f4d30',
  s7: '#5b3623',
  s8: '#3f261a',
} as const;
export type SkinTone = keyof typeof SKIN_TONES;

export const HAIR_STYLES = [
  'short',
  'bob',
  'long',
  'ponytail',
  'braids',
  'curly',
  'afro',
  'puffs',
  'buzz',
  'waves',
  'bun',
  'bald',
  'headscarf',
] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const HAIR_COLORS = {
  black: '#2a2326',
  brown: '#5a3a28',
  chestnut: '#8a4f2c',
  ginger: '#d06a2c',
  blond: '#e9c46a',
  grey: '#b9bcc4',
  white: '#f4f1ea',
  pink: '#f58fb0',
  blue: '#5c8ee6',
  mint: '#7fd3b5',
} as const;
export type HairColor = keyof typeof HAIR_COLORS;

export const AIDS = ['none', 'glasses', 'hearing-aid', 'wheelchair'] as const;
export type Aid = (typeof AIDS)[number];

export interface AvatarLook {
  body: BodySize;
  skin: SkinTone;
  hair: HairStyle;
  hairColor: HairColor;
  aid: Aid;
  /** Main colour of the basic clothes, hex. Special outfits come from the wardrobe. */
  color: string;
}

export const DEFAULT_AVATAR: AvatarLook = {
  body: 'small',
  skin: 's3',
  hair: 'short',
  hairColor: 'brown',
  aid: 'none',
  color: '#f2784b',
};

/** Decoration that a globe scatters on its map. The model is looks/props/<id>.json. */
export interface PropSpec {
  id: string;
  /** Where it may stand. */
  on: 'green' | 'pavement' | 'roof' | 'water' | 'edge';
  /** Relative frequency. */
  weight: number;
  /** Size range in metres. */
  size: [min: number, max: number];
}
