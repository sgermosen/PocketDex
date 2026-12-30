import type { DeformStep } from '../geometry/deform.ts';

/** The recipe of one model as written in packages/content/looks. See the README there for the vocabulary. */

/** Folders of recipes. */
export const KINDS = ['creatures', 'props', 'avatar'] as const;
export type Kind = (typeof KINDS)[number];

/** "a" (palette letter), "#ffaa00", "a+20" (lighter), "a-15" (darker) or "a*b30" (30 % of b mixed into a). */
export type ColorRef = string;
/** One colour, or an airbrushed fade along the part: [low, high, from, to]. */
export type ColorSpec = ColorRef | [ColorRef, ColorRef, number?, number?];
/** Crisp ring on a part: [from, to, colour] along its length. */
export type Band = [number, number, ColorRef];
/** [kind, amount, times per second, phase, axis] */
export type Move = [kind: string, amount?: number, hz?: number, phase?: number, axis?: number];

export interface PaintLayer {
  p: string;
  [argument: string]: unknown;
}

export interface Socket {
  /** Name of a socket, refined by the numbers below. */
  at?: string;
  /** Id of the host part, "body" when left out. */
  p?: string;
  az?: number;
  el?: number;
  y?: number;
  uv?: [number, number];
  /** How deep the part sits in the skin. */
  sink?: number;
  /** Distance from the skin, for things that hang beside it. */
  out?: number;
  /** 0 = along the skin normal, 1 = straight up. */
  upright?: number;
}

/** Where a part sits and how it moves; understood by every part, shape or kit. */
export interface Placement {
  id?: string;
  on?: string | Socket;
  at?: number[];
  rot?: number[];
  scale?: number | number[];
  mirror?: boolean;
  bone?: string;
  move?: Move | Move[];
  joint?: boolean;
  pivot?: number[];
  /** Extra turn in degrees while happy / while misted. */
  cheer?: number[];
  droop?: number[];
  /** Floats on purpose: rain drops, sparks, a satellite. */
  loose?: boolean;
}

/** Skin of a shape. */
export interface Surface {
  c?: ColorSpec;
  mat?: string;
  paint?: PaintLayer[];
  bands?: Band[];
  side?: ColorRef;
  rough?: number;
  glow?: number;
  glowAt?: [number, number];
  alpha?: number;
  relief?: number;
  valley?: number;
  ao?: number;
  density?: number;
}

export interface PartSpec extends Placement, Surface {
  shape?: string;
  use?: string;
  parts?: PartSpec[];
  /** Removes the part with this id from the recipe that is extended. */
  gone?: boolean;
  deform?: DeformStep[];
  /** Bends softly with the body instead of riding rigidly on it. */
  soft?: boolean;
  /** Number of joints along a long part (tails, capes). */
  chain?: number;
  wave?: Move;
  /** Arguments of the shape or the kit part. */
  [argument: string]: unknown;
}

export interface EyeSpec {
  kind?: string;
  size?: number;
  ink?: ColorRef;
  glow?: ColorRef;
  chalk?: ColorRef;
  iris?: ColorRef;
  dy?: number;
  /** Size of the right eye compared to the left one. */
  odd?: number;
  roll?: number;
  dome?: number;
  hug?: number;
  shape?: Record<string, unknown>;
}

export interface FaceSpec {
  on?: string | string[];
  x?: number;
  /** Height of the eyes; measured on the head when left out, like the gap and the sizes. */
  y?: number;
  gap?: number;
  /** 1 = a single eye in the middle. */
  eyes?: number;
  /** Side of an eye that stays closed: -1 the viewer's left, 1 right. */
  wink?: number;
  /** Turns the whole face in degrees; 180 = upside down. */
  roll?: number;
  yaw?: number;
  pitch?: number;
  eye?: string | EyeSpec;
  skin?: ColorRef;
  tongue?: ColorRef;
  /** false for beaks, snouts and masks that bring their own. */
  mouth?: string | false;
  happy?: string;
  sad?: string;
  calm?: string;
  mouthX?: number;
  mouthY?: number;
  mouthSize?: number;
  mouthRoll?: number;
  line?: number;
  blush?: ColorRef | false;
  blushX?: number;
  blushY?: number;
  blushSize?: number;
  blushKind?: string;
}

/** Flat picture glued to the skin. */
export interface StickerSpec {
  on?: string;
  at: [number, number];
  size: [number, number];
  c?: ColorRef;
  paint: PaintLayer[];
  yaw?: number;
  pitch?: number;
  roll?: number;
  lift?: number;
  res?: number;
  hug?: number;
}

export interface LifeSpec {
  breath?: number;
  sway?: number;
  hop?: number;
  speed?: number;
  float?: number;
}

export interface Look {
  id?: string;
  /** Working title and idea, for people only. */
  name?: string;
  memory?: string;
  /** Id of another recipe this one starts from; everything written here changes it. */
  extends?: string;
  pal: Record<string, ColorRef>;
  /** Default finish of all parts. */
  mat?: string;
  parts: PartSpec[];
  face?: FaceSpec;
  /** More faces, for things with several characters: they change their expressions together. */
  faces?: FaceSpec[];
  stickers?: StickerSpec[];
  /** Heights between which the body bends. */
  spine?: [number, number];
  pose?: Record<string, number[]>;
  life?: LifeSpec;
  /** Geometry detail, 1 = normal. */
  detail?: number;
  /** Portrait: turn of the model, and another moment than the usual one. */
  yaw?: number;
  portrait?: { clip?: string; at?: number; face?: string };
  /** Height in metres in the world, overrides the size that follows from rarity and stage. */
  height?: number;
  /** Warnings of the checker that are right as they are, word for word. */
  meant?: string[];
}
