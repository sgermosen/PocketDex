/**
 * The soft-spot chart. It is not "what hurts it" but "what does it need?".
 * Every element needs exactly two others, is needed by exactly two, and grumbles at exactly one.
 */

import { BALANCE } from './balance.ts';
import type { Species } from './content-types.ts';
import type { ElementId } from './ids.ts';
import { ELEMENTS } from './ids.ts';

export interface SoftSpot {
  needs: ElementId;
  /** Shown to the player, so the chart can be learned by common sense. */
  because: string;
}

export const SOFT_SPOTS: Record<ElementId, [SoftSpot, SoftSpot]> = {
  cozy: [
    { needs: 'sweet', because: 'Hot cocoa needs a marshmallow.' },
    { needs: 'frost', because: 'Nothing beats the cool side of the pillow.' },
  ],
  splash: [
    { needs: 'play', because: 'A bath is no fun without a toy boat.' },
    { needs: 'breeze', because: 'Little sails love a little wind.' },
  ],
  bloom: [
    { needs: 'splash', because: 'Every flower gets thirsty.' },
    { needs: 'shine', because: 'Sunshine makes it stretch.' },
  ],
  breeze: [
    { needs: 'play', because: 'The wind has been waiting for a kite.' },
    { needs: 'bloom', because: 'It loves to blow dandelions.' },
  ],
  pebble: [
    { needs: 'splash', because: 'Stones dream of skipping across a pond.' },
    { needs: 'bloom', because: 'A moss hat makes any stone feel fancy.' },
  ],
  frost: [
    { needs: 'cozy', because: 'Brrr! It needs a warm hug.' },
    { needs: 'shine', because: 'One sunbeam and it sparkles.' },
  ],
  zap: [
    { needs: 'pebble', because: 'Something steady to hold on to.' },
    { needs: 'dream', because: 'Even batteries need a rest.' },
  ],
  tune: [
    { needs: 'breeze', because: 'Songs travel on the wind.' },
    { needs: 'pebble', because: 'Every song needs a steady beat.' },
  ],
  sweet: [
    { needs: 'frost', because: 'Ice cream must stay cold!' },
    { needs: 'tune', because: 'A cake is waiting for its birthday song.' },
  ],
  dream: [
    { needs: 'cozy', because: 'Dreams come easily under a blanket.' },
    { needs: 'tune', because: 'A lullaby makes eyes heavy.' },
  ],
  shine: [
    { needs: 'dream', because: 'Stars need the night to be seen.' },
    { needs: 'zap', because: 'One tiny spark and it lights up.' },
  ],
  play: [
    { needs: 'zap', because: 'Toys need fresh batteries.' },
    { needs: 'sweet', because: 'Time out! Snack break.' },
  ],
};

export const GRUMBLES: Record<ElementId, { at: ElementId; because: string }> = {
  cozy: { at: 'splash', because: 'Soggy socks are the worst.' },
  splash: { at: 'zap', because: 'Never mix water and electricity!' },
  bloom: { at: 'frost', because: 'Chilly petals, no thank you.' },
  breeze: { at: 'pebble', because: 'Walls are so rude to the wind.' },
  pebble: { at: 'tune', because: 'Loud music rattles the rocks.' },
  frost: { at: 'breeze', because: 'Wind makes the cold colder.' },
  zap: { at: 'bloom', because: 'All tangled up in vines.' },
  tune: { at: 'sweet', because: 'Sticky piano keys!' },
  sweet: { at: 'shine', because: 'It is melting!' },
  dream: { at: 'play', because: 'Too noisy to sleep.' },
  shine: { at: 'cozy', because: 'Nobody can see it under a blanket.' },
  play: { at: 'dream', because: 'Nap time? But the game just started!' },
};

export type CharmEffect = 'soft' | 'plain' | 'prickly';

export function charmEffect(charm: ElementId, target: ElementId): CharmEffect {
  const soft = SOFT_SPOTS[target];
  if (soft[0].needs === charm || soft[1].needs === charm) return 'soft';
  return GRUMBLES[target].at === charm ? 'prickly' : 'plain';
}

export const multiplierOf = (effect: CharmEffect): number =>
  effect === 'soft' ? BALANCE.purify.soft : effect === 'prickly' ? BALANCE.purify.prickly : 1;

export const charmMultiplier = (charm: ElementId, target: ElementId): number =>
  multiplierOf(charmEffect(charm, target));

export const softSpotsOf = (element: ElementId): [ElementId, ElementId] => [
  SOFT_SPOTS[element][0].needs,
  SOFT_SPOTS[element][1].needs,
];

type Wishes = Pick<Species, 'element' | 'softSpot'>;

/**
 * What helps this one in a meeting: its own soft spot first, then the two of its element. The own one only ever comes in
 * addition, so what a child has learned from the chart stays true. A Cheer-Off asks charmEffect(): there only the element counts.
 */
export const softSpotsFor = ({ element, softSpot }: Wishes): ElementId[] => [
  ...(softSpot ? [softSpot.needs] : []),
  ...softSpotsOf(element),
];

/** What a charm does to this one in a meeting. */
export const effectOn = (charm: ElementId, species: Wishes): CharmEffect =>
  species.softSpot?.needs === charm ? 'soft' : charmEffect(charm, species.element);

/** Elements whose soft spot is this charm. */
export const neededBy = (charm: ElementId): ElementId[] => ELEMENTS.filter((e) => charmEffect(charm, e) === 'soft');
