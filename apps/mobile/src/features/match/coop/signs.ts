/** The four signs of a table as pictures: a child reads them to somebody, and somebody touches them. Every sign has one picture, for ever. */
import type { IconName } from '../../../ui/index.ts';

export const SIGNS = {
  B: 'balloon',
  C: 'candle',
  D: 'dice',
  F: 'fireworks',
  G: 'glasses',
  H: 'hat',
  J: 'jar',
  K: 'lantern-key',
  M: 'moon',
  N: 'snowman',
  P: 'paw',
  Q: 'mug',
  R: 'rocket',
  S: 'sun',
  T: 'camera',
  V: 'envelope',
  W: 'watch',
  X: 'parcel',
  Y: 'ice-pop',
  Z: 'pumpkin',
  '2': 'umbrella',
  '3': 'strawberry',
  '4': 'cloud',
  '5': 'drop',
  '6': 'apple-slice',
  '7': 'crown',
  '8': 'popcorn',
  '9': 'sofa',
} as const satisfies Record<string, IconName>;
export type Sign = keyof typeof SIGNS;

/** The letters first and then the numbers, as they stand on the pad. An object would put the numbers in front. */
export const PAD: readonly Sign[] = [...'BCDFGHJKMNPQRSTVWXYZ23456789'] as Sign[];
export const CODE_LENGTH = 4;

export const isSign = (one: string): one is Sign => Object.hasOwn(SIGNS, one);
/** What stands in a code. A sign of a newer version, which this one cannot draw, is left out. */
export const signsOf = (code: string): Sign[] => [...code.toUpperCase()].filter(isSign);
