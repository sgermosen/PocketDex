/**
 * All colours of the app. The look: a toy box on a kitchen table at golden hour. Cream paper, felt, moulded
 * vinyl, plum-navy text and one strong accent that changes with the globe.
 */
import type { ElementId, MoodId, Rarity, RealmTheme } from '@game/core';
import { contrast, highlight, mix, readableUnder, shadow } from './colour-math.ts';

/** Text and outlines. Never pure black: ink on paper. */
export const INK = '#2b2540';

export const colours = {
  ink: INK,
  /** Second line of text. Still readable in the sun on every paper colour. */
  inkSoft: '#544b70',
  /** Only for decoration, never for text. */
  inkFaint: '#9a91ad',
  /** Text and icons on dark or strong surfaces. */
  cream: '#fffaf0',

  /** Sheets and cards. */
  paper: '#fff7e6',
  paperLight: '#fffdf6',
  paperDeep: '#f8e9ca',
  paperEdge: '#e5cd9f',
  /** Thread of the seams on paper. */
  stitch: '#d9b77e',

  /** Table and shelf. */
  wood: '#d79a5b',
  woodLight: '#efbf85',
  woodDeep: '#a8683a',

  /** Lantern light. */
  honey: '#ffbf3a',
  honeyDeep: '#d9810f',

  coral: '#e4574c',
  berry: '#d2437a',
  leaf: '#4f9e4a',
  teal: '#17918b',
  sky: '#2f86c9',
  navy: '#3a4a8c',

  /** Meanings. Always together with an icon, never by colour alone. */
  good: '#3f8f43',
  careful: '#d9720f',
  stop: '#c9382f',

  /** Behind sheets and dialogs. */
  veil: 'rgba(43,37,64,0.46)',
} as const;

/** One colour as a moulded toy: face, underside, lit edge, outline and the text that sits on it. */
export interface Vinyl {
  face: string;
  /** Lit top edge. */
  light: string;
  /** Lower part of the face. */
  shade: string;
  /** Thick underside of a button. */
  lip: string;
  /** Outline and pressed parts. */
  rim: string;
  /** Text and icons on the face, always at least 4.5 : 1. */
  on: string;
  /** The colour as writing on paper: as deep as it has to be, because a white creature has a page in the album, too. Always at least 4.5 : 1. */
  ink: string;
}

const vinylCache = new Map<string, Vinyl>();

/** Every surface colour is derived from one hex, so a new globe only needs its accent. */
export function vinyl(colour: string): Vinyl {
  const known = vinylCache.get(colour);
  if (known) return known;
  const dark = contrast(colour, INK) >= 6.2;
  const face = dark ? colour : readableUnder(colour, colours.cream, 4.5);
  const made: Vinyl = {
    face,
    light: highlight(face, dark ? 0.55 : 0.34),
    shade: shadow(face, 0.12),
    lip: shadow(face, dark ? 0.3 : 0.34),
    rim: shadow(face, dark ? 0.52 : 0.5),
    on: dark ? INK : colours.cream,
    ink: readableUnder(colour, colours.paperDeep, 4.5),
  };
  vinylCache.set(colour, made);
  return made;
}

export interface ElementColours {
  main: string;
  accent: string;
}
/** Colour is never the only sign: every element also has its own picture and badge shape. */
export const ELEMENT_COLOURS: Record<ElementId, ElementColours> = {
  cozy: { main: '#d9683f', accent: '#ffe7c7' },
  splash: { main: '#1fa3b8', accent: '#ff8d74' },
  bloom: { main: '#58a83f', accent: '#ff9ec1' },
  breeze: { main: '#58b2ea', accent: '#ffffff' },
  pebble: { main: '#b08d5f', accent: '#8fae55' },
  frost: { main: '#8fd3ee', accent: '#d6fff1' },
  zap: { main: '#ffcb2e', accent: '#2f3a78' },
  tune: { main: '#8a5fc7', accent: '#f0bf57' },
  sweet: { main: '#f2719f', accent: '#c98543' },
  dream: { main: '#4d56a8', accent: '#cdb9f5' },
  shine: { main: '#ffb02e', accent: '#ffd9a8' },
  play: { main: '#e5483f', accent: '#23a89c' },
};

export const MOOD_COLOURS: Record<MoodId, string> = {
  grumpy: '#e8604f',
  gloomy: '#6d9bd6',
  shy: '#f7a6b8',
  scared: '#a593dc',
  silly: '#8ccf5a',
  jumpy: '#ff9a3d',
  curious: '#35b8a6',
  sleepy: '#7f8ed0',
};

/** Sewing-button colours. Calm on purpose: rarity is a fact in an album, not a prize. */
export const RARITY_COLOURS: Record<Rarity, string> = {
  common: '#c79a66',
  uncommon: '#6fae5b',
  rare: '#4a97d2',
  epic: '#d4608f',
  legendary: '#e8a92f',
};

/** What the UI takes from the globe that is placed right now. */
export interface RealmColours {
  accent: string;
  /** Behind everything while the 3D stage is loading. */
  sky: [top: string, bottom: string];
  ground: string;
  /** Soft tint of the accent for felt patches and selected rows. */
  tint: string;
}

export const HOME_REALM: RealmColours = {
  accent: colours.coral,
  sky: ['#4d5aa8', '#ffc58f'],
  ground: '#e9b98a',
  tint: mix(colours.coral, colours.paper, 0.8),
};

export const realmColours = (theme: Pick<RealmTheme, 'accent' | 'sky' | 'ground'> | undefined): RealmColours =>
  theme
    ? { accent: theme.accent, sky: theme.sky, ground: theme.ground, tint: mix(theme.accent, colours.paper, 0.8) }
    : HOME_REALM;
