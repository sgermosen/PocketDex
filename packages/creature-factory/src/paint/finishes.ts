/**
 * Finishes an artist can name ("mat": "flock"). A finish is painted into the metallic-roughness and normal
 * atlas, so parts with different finishes still are one draw call. Only glass is really transparent: the engine
 * of the app darkens everything that is half transparent, so jelly and gauze are painted illusions.
 */
export type ReliefName = 'flock' | 'knit' | 'weave' | 'grain' | 'wood';

export interface Finish {
  about: string;
  /** 0 mirror, 1 chalk. Clear coats are folded in, because the engine on the phone has no second layer. */
  rough: number;
  metal?: number;
  /** Shines by itself, 0..1. */
  glow?: number;
  /** [pattern, tiles per unit, depth] */
  relief?: [ReliefName, number, number];
  /** Light that travels through the material and gathers at the bottom, 0..1. */
  inner?: number;
  /** Opacity in the middle and at the outline; only for materials one looks through. */
  alpha?: number;
  rim?: number;
}

export const FINISHES: Record<string, Finish> = {
  vinyl: { about: 'the house finish: smooth designer toy with a soft shine', rough: 0.36 },
  gloss: { about: 'lacquered and shiny: buttons, plastic, painted wood', rough: 0.2 },
  matte: { about: 'soft touch without shine: soles, cushions, marshmallow', rough: 0.72 },
  rubber: { about: 'wet looking rubber: boots, balls, tyres', rough: 0.26 },
  ceramic: { about: 'glazed like a mug, the brightest highlights', rough: 0.14 },
  pearl: { about: 'like ceramic but milky: teeth, shells, moons', rough: 0.18 },
  wax: { about: 'crayon and candle', rough: 0.48, relief: ['grain', 1.6, 0.3] },
  flock: { about: 'short velvet fur: animals, felt, moss', rough: 0.95, relief: ['flock', 8.5, 0.3] },
  knit: { about: 'thick knitted wool with visible stitches', rough: 0.92, relief: ['knit', 2, 1] },
  cloth: { about: 'woven cotton: blankets, pillows, capes', rough: 0.88, relief: ['weave', 3.4, 0.5] },
  satin: { about: 'smooth ribbon, leaves, petals', rough: 0.42 },
  paper: { about: 'cardboard and paper', rough: 0.88, relief: ['grain', 2.2, 0.22] },
  stone: { about: 'pebble with a fine grain', rough: 0.6, relief: ['grain', 1.5, 0.5] },
  wood: { about: 'lightly varnished wood with rings', rough: 0.56, relief: ['wood', 1.1, 0.5] },
  cream: { about: 'whipped cream, icing, soap foam', rough: 0.5 },
  metal: { about: 'polished brass, gold or copper', rough: 0.26, metal: 0.85 },
  steel: { about: 'brushed steel and tin', rough: 0.34, metal: 0.8 },
  glow: { about: 'shines strongly: flames, lamps, stars', rough: 0.6, glow: 0.9 },
  ember: { about: 'glows softly from inside: coals, lit windows', rough: 0.55, glow: 0.42 },
  jelly: {
    about: 'water, jelly, gummy bears: wet shine, light gathers at the bottom',
    rough: 0.07,
    glow: 0.14,
    inner: 1,
  },
  glass: {
    about: 'clear glass to look through: bubbles, jars, bulbs; highlights are painted on',
    rough: 0.05,
    alpha: 0.08,
    rim: 0.46,
  },
  gel: {
    about: 'see-through jelly or water with something inside; choose a light colour',
    rough: 0.07,
    glow: 0.85,
    alpha: 0.62,
    rim: 0.96,
  },
  gauze: { about: 'thin milky wings, veils, petals against the light', rough: 0.34, glow: 0.2, inner: 0.35 },
};

export function finishOf(name: string): Finish {
  const found = FINISHES[name];
  if (!found) throw new Error(`Unknown finish "${name}"`);
  return found;
}
