/**
 * Player names come from word lists, so nobody can share personal data or write to a stranger. The English pair is
 * what is stored and sent; every reader sees it in their own language (`nickname` of the translator in @game/i18n).
 */
import { Rng } from './rng.ts';

/** Names in saves are checked against these lists: words may be added, but none may change or go away. */
export const NICKNAME_FIRST = [
  'Little',
  'Brave',
  'Sunny',
  'Cosy',
  'Quiet',
  'Merry',
  'Swift',
  'Gentle',
  'Lucky',
  'Clever',
  'Bouncy',
  'Kind',
  'Starry',
  'Mossy',
  'Golden',
  'Silver',
  'Jolly',
  'Curious',
  'Windy',
  'Snowy',
  'Honey',
  'Minty',
  'Velvet',
  'Pepper',
  'Coral',
  'Breezy',
  'Marble',
  'Twinkly',
  'Peachy',
  'Rainy',
  'Wandering',
  'Dancing',
  'Humming',
  'Smiling',
  'Giggling',
  'Whistling',
  'Hopping',
  'Dreamy',
  'Toasty',
  'Crunchy',
] as const;
export const NICKNAME_SECOND = [
  'Lantern',
  'Acorn',
  'Comet',
  'Pancake',
  'Otter',
  'Pebble',
  'Teapot',
  'Kite',
  'Button',
  'Muffin',
  'Robin',
  'Clover',
  'Marmot',
  'Biscuit',
  'Fern',
  'Puddle',
  'Beetle',
  'Cricket',
  'Walnut',
  'Heron',
  'Mitten',
  'Noodle',
  'Badger',
  'Sparrow',
  'Mushroom',
  'Drum',
  'Lemon',
  'Compass',
  'Hedgehog',
  'Cloud',
  'Pumpkin',
  'Ladybird',
  'Snail',
  'Turnip',
  'Moth',
  'Raindrop',
  'Boot',
  'Whistle',
  'Tortoise',
  'Radish',
] as const;
export type NicknameFirst = (typeof NICKNAME_FIRST)[number];
export type NicknameSecond = (typeof NICKNAME_SECOND)[number];

/** 1600 combinations; players only need to recognise their own family. */
export function nickname(seed: number): string {
  const rng = new Rng(seed);
  return `${rng.pick(NICKNAME_FIRST)} ${rng.pick(NICKNAME_SECOND)}`;
}

export function isNickname(text: unknown): text is string {
  if (typeof text !== 'string') return false;
  const [a, b, ...rest] = text.split(' ');
  return (
    rest.length === 0 &&
    (NICKNAME_FIRST as readonly string[]).includes(a ?? '') &&
    (NICKNAME_SECOND as readonly string[]).includes(b ?? '')
  );
}

/**
 * Pet names are typed freely, so only this family sees them: neither an offered creature nor a Cheer-Off has one.
 * Returns the cleaned name, '' to remove it, or null when it is not allowed.
 */
export function cleanPetName(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const name = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (name.length > 14) return null;
  return /^[\p{L}\p{M}\p{N} '’.!-]*$/u.test(name) ? name : null;
}
