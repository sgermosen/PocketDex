/**
 * Finishes an artist can name ("mat": "flock"). A finish is painted into the metallic-roughness and normal
 * atlas, so parts with different finishes still are one draw call. Finishes with an `alpha` go to the
 * translucent primitive.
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
  /** Lifts shadows a little: light that travels through soft material. */
  soft?: number;
  alpha?: number;
}

export const FINISHES: Record<string, Finish> = {
  vinyl: { about: 'the house finish: smooth designer toy with a soft shine', rough: 0.36, soft: 0.6 },
  gloss: { about: 'lacquered and shiny: buttons, plastic, painted wood', rough: 0.2, soft: 0.45 },
  matte: { about: 'soft touch without shine: soles, cushions, marshmallow', rough: 0.72, soft: 0.7 },
  rubber: { about: 'wet looking rubber: boots, balls, tyres', rough: 0.26, soft: 0.35 },
  ceramic: { about: 'glazed like a mug, the brightest highlights', rough: 0.14, soft: 0.4 },
  pearl: { about: 'like ceramic but milky: teeth, shells, moons', rough: 0.18, soft: 0.8 },
  wax: { about: 'crayon and candle', rough: 0.48, soft: 1, relief: ['grain', 1.6, 0.3] },
  flock: { about: 'short velvet fur: animals, felt, moss', rough: 0.95, soft: 0.85, relief: ['flock', 8.5, 0.3] },
  knit: { about: 'thick knitted wool with visible stitches', rough: 0.92, soft: 0.7, relief: ['knit', 2.3, 1] },
  cloth: { about: 'woven cotton: blankets, pillows, capes', rough: 0.88, soft: 0.6, relief: ['weave', 3.4, 0.5] },
  satin: { about: 'smooth ribbon, leaves, petals', rough: 0.42, soft: 0.5 },
  paper: { about: 'cardboard and paper', rough: 0.88, soft: 0.5, relief: ['grain', 2.2, 0.22] },
  stone: { about: 'pebble with a fine grain', rough: 0.6, soft: 0.35, relief: ['grain', 1.5, 0.5] },
  wood: { about: 'lightly varnished wood with rings', rough: 0.56, soft: 0.4, relief: ['wood', 1.1, 0.5] },
  cream: { about: 'whipped cream, icing, soap foam', rough: 0.5, soft: 1 },
  metal: { about: 'polished brass, gold or copper', rough: 0.26, metal: 0.85, soft: 0 },
  steel: { about: 'brushed steel and tin', rough: 0.34, metal: 0.8, soft: 0 },
  glow: { about: 'shines strongly: flames, lamps, stars', rough: 0.6, glow: 0.9, soft: 1 },
  ember: { about: 'glows softly from inside: coals, lit windows', rough: 0.55, glow: 0.42, soft: 1 },
  jelly: { about: 'translucent water, jelly, gummy', rough: 0.08, alpha: 0.78 },
  glass: { about: 'clear glass: bubbles, jars, bulbs', rough: 0.05, alpha: 0.16 },
  aura: { about: 'a halo of light around a glowing part', rough: 1, glow: 1, alpha: 0.28 },
  gauze: { about: 'thin see-through wings and veils', rough: 0.4, alpha: 0.5 },
};

export function finishOf(name: string): Finish {
  const found = FINISHES[name];
  if (!found) throw new Error(`Unknown finish "${name}"`);
  return found;
}
