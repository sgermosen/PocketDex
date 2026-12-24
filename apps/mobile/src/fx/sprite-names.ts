/** Order of the little pictures on the sheet of sprites.ts. The recipes only know their numbers. */
export const SPRITES = [
  // confetti turns in the air: four widths of the same piece
  'card-0',
  'card-1',
  'card-2',
  'card-3',
  'round-0',
  'round-1',
  'round-2',
  'round-3',
  'button',
  'streamer',
  'heart',
  'petal',
  'spark',
  'dust',
  'puff',
  'ray',
  'ring',
] as const;
export type SpriteName = (typeof SPRITES)[number];
export const spriteIndex = (name: SpriteName): number => SPRITES.indexOf(name);
