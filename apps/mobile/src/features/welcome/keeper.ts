/** The keeper before "That's me!": what the phone guesses, and what a finger has changed. Nothing of it is saved before that. */
import type { AgeBand, AvatarLook, BodySize } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';

/** Only what somebody has touched. Everything else may still follow the age. */
export interface Draft {
  look: Partial<AvatarLook>;
  /** The English pair that is stored, see nicknames.ts in @game/core. null = the one that the player has already. */
  name: string | null;
}
export const UNTOUCHED: Draft = { look: {}, name: null };

/** A first picture that already resembles whoever plays. */
const SIZES: Record<AgeBand, BodySize> = { little: 'small', kid: 'medium', tween: 'medium', adult: 'tall' };

const parts = Object.keys(DEFAULT_AVATAR) as Array<keyof AvatarLook>;
const changes = (from: AvatarLook, to: AvatarLook): Partial<AvatarLook> =>
  Object.fromEntries(parts.filter((part) => from[part] !== to[part]).map((part) => [part, to[part]]));

export function lookOf(profile: { avatar: AvatarLook; ageBand: AgeBand }, draft: Draft): AvatarLook {
  const { avatar, ageBand } = profile;
  const untouched = parts.every((part) => avatar[part] === DEFAULT_AVATAR[part]);
  return { ...avatar, ...(untouched ? { body: SIZES[ageBand] } : {}), ...draft.look };
}

/** Somebody has changed the picture that `lookOf` gave. */
export const withLook = (draft: Draft, before: AvatarLook, after: AvatarLook): Draft => ({
  ...draft,
  look: { ...draft.look, ...changes(before, after) },
});

/**
 * Whoever is 4 to 6 years old cannot read: the voice of the phone comes on with that answer, and goes again when the answer was a
 * mistake. null = leave it as it is, for example for a grandmother who has switched it on herself.
 */
export function readAloudFor(before: AgeBand | null, now: AgeBand): boolean | null {
  if (now === 'little') return true;
  return before === 'little' ? false : null;
}
