/** What can be chosen about a keeper, in the order of the shelves, and what the dice may do with it. No React, no store. */
import type { AvatarLook } from '@game/core';
import { AIDS, BODY_SIZES, HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '@game/core';

export type LookPart = keyof AvatarLook;
export const LOOK_PARTS = ['body', 'skin', 'hair', 'hairColor', 'aid', 'color'] as const satisfies readonly LookPart[];

/** Favourite colours. The rules know any colour; these ones look good on a coat, a scarf and a pair of glasses. */
export const FAVOURITES = {
  orange: '#f2784b',
  red: '#d9403f',
  pink: '#f58fb0',
  violet: '#9168d0',
  navy: '#3f4f98',
  blue: '#3f86d8',
  sky: '#7cc4f2',
  teal: '#27aca0',
  green: '#62b54d',
  yellow: '#ffc93d',
  white: '#f7f1e6',
  black: '#4a4360',
} as const;

export interface LookChoice<P extends LookPart = LookPart> {
  /** Its name is the text `onboarding.look.<part>.<id>`. */
  id: string;
  value: AvatarLook[P];
}
const named = <T extends string>(ids: readonly T[]): Array<{ id: string; value: T }> =>
  ids.map((id) => ({ id, value: id }));
const keys = <T extends string>(of: Record<T, unknown>): T[] => Object.keys(of) as T[];

export const LOOK_CHOICES: { readonly [P in LookPart]: ReadonlyArray<LookChoice<P>> } = {
  body: named(BODY_SIZES),
  skin: named(keys(SKIN_TONES)),
  hair: named(HAIR_STYLES),
  hairColor: named(keys(HAIR_COLORS)),
  aid: named(AIDS),
  color: Object.entries(FAVOURITES).map(([id, value]) => ({ id, value })),
};

/** Can have a reason that is nobody's business. The dice neither give it nor take it away. */
const PERSONAL: ReadonlySet<string> = new Set<AvatarLook['hair']>(['bald', 'headscarf']);

/**
 * The surprise: other hair, another hair colour, another favourite colour, so every roll can be seen. Body, skin and helpers are the
 * person: nobody rolls them.
 */
export function rollLook(look: AvatarLook, random: () => number): AvatarLook {
  const other = <P extends LookPart>(part: P, fits: (value: AvatarLook[P]) => boolean = () => true): AvatarLook[P] => {
    const offered = LOOK_CHOICES[part].filter(({ value }) => value !== look[part] && fits(value));
    return offered[Math.floor(random() * offered.length)]?.value ?? look[part];
  };
  return {
    ...look,
    hair: PERSONAL.has(look.hair) ? look.hair : other('hair', (hair) => !PERSONAL.has(hair)),
    hairColor: other('hairColor'),
    color: other('color'),
  };
}
