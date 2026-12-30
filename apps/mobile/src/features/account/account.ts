/** What the pages of the family account ask before they show something. Without React, so that a test can go through all of it. */
import type { AvatarLook, ChangeKidRequest, DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import { DAY, dayKey, nickname, PASSWORD_LENGTH } from '@game/core';
import type { Translator } from '@game/i18n';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import type { LegalBlock, LegalWord } from '../../contracts/legal.ts';
import type { SessionStore } from '../../contracts/state.ts';

export type Step = 'register' | 'login' | 'letter' | 'manage';
export type AccountPage = 'choose' | 'register' | 'login' | 'arriving' | 'letter' | 'manage' | 'child' | 'again';
export type Who = Pick<SessionStore, 'status' | 'role' | 'problem' | 'emailVerified' | 'family'> &
  Partial<Pick<SessionStore, 'deleteAfter'>>;

/** Which page is right for whoever holds this phone. `step` is what they have asked for, and it counts only where it is possible. */
export function page({ status, role, problem, emailVerified, family, deleteAfter }: Who, step?: Step): AccountPage {
  if (status === 'guest') return step === 'register' || step === 'login' ? step : 'choose';
  // somebody whose session is over signs in again. A child has no password: the code of a grown-up brings it back
  if (problem === 'expired') return role === 'adult' && step === 'login' ? 'login' : 'again';
  if (role === 'kid') return 'child';
  if (step === 'letter' && !emailVerified) return 'letter';
  // whoever is about to leave, or is paused, looks for the account and not for a letter
  if (emailVerified || step === 'manage' || problem === 'suspended' || deleteAfter) return 'manage';
  // until the server has said who has just signed in, nobody knows whether a letter waits for them. Only a new account always has one
  return family || step === 'register' ? 'letter' : 'arriving';
}

/** What somebody has asked for, one after the other. The first one came with the screen. */
export type Trail = ReadonlyArray<Step | undefined>;
/** A page lies on the trail only once: whoever goes from the letter to the account and to the letter again is where they were. */
export function onward(who: Who, trail: Trail, step: Step): Trail {
  const there = page(who, step);
  const before = trail.findIndex((one) => page(who, one) === there);
  return before < 0 ? [...trail, step] : trail.slice(0, before + 1);
}
/**
 * "Back" always shows another page, or leaves (null). Signing in turns several steps into the same page, and a touch on "back" that changes
 * nothing looks broken.
 */
export function backward(who: Who, trail: Trail): Trail | null {
  const here = page(who, trail.at(-1));
  const other = trail.findLastIndex((one) => page(who, one) !== here);
  return other < 0 ? null : trail.slice(0, other + 1);
}

/**
 * The page that lies on the overview, and whom it is about: a child, or whoever holds this phone and wants to go. Ids, not people: whoever is deleted on
 * another phone is gone here as well.
 */
export type Inside = { page: 'child' | 'figure' | 'leave'; who: string } | null;
/** Without `kid`: the own account. null = that page is about nobody any more, for example because somebody else has signed in meanwhile. */
export function whose(
  inside: Inside,
  { family, playerId, deleteAfter }: Pick<SessionStore, 'family' | 'playerId' | 'deleteAfter'>,
): { kid?: MemberInfo } | null {
  if (!inside) return null;
  // whoever has asked for it already finds on the first page when it is, and how to change that
  if (inside.page === 'leave' && inside.who === playerId) return deleteAfter === null ? {} : null;
  const kid = family?.members.find((one) => one.playerId === inside.who && one.role === 'kid');
  return kid ? { kid } : null;
}
/**
 * What is on the screen, which is not always what was asked for last. Whoever has asked for a letter with a new password (`letter`) knows why this phone
 * is signed out by now: the page that explains it would only stand in the way of the login. And behind the login they stand where they were.
 */
export function onScreen(
  { problem }: Who,
  trail: Trail,
  { inside, letter }: { inside: Inside; letter: boolean },
): Trail {
  if (problem === 'expired') return letter ? ['login'] : trail;
  return inside ? ['manage'] : trail;
}

// ---------------------------------------------------------------- what people type

/** The oldest year that the server takes for a person. */
const OLDEST = 119;
/** Only whether it can be a year of birth. Nothing here says which years are welcome: that would be a hint. */
export function yearOk(text: string, now: number): boolean {
  if (!/^\d{4}$/.test(text.trim())) return false;
  const age = new Date(now).getUTCFullYear() - Number(text);
  return age >= 0 && age <= OLDEST;
}

/** How many signs are still missing. 0 = long enough. Nobody has to think about capitals and digits: longer is better than complicated. */
export const passwordNote = (text: string): number => Math.max(0, PASSWORD_LENGTH.min - text.length);

/** Catches a forgotten "@" and a missing end. Whether somebody reads it shows only the letter. */
export const emailLooksRight = (text: string): boolean => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(text.trim());

const FAMILY_NAME = /^[\p{L}\p{M}\p{N}\p{Emoji_Presentation} '’.,&!-]+$/u;
export const FAMILY_NAME_LENGTH = 30;
/** The name as the server will keep it. null = it would not take this one. */
export function familyName(typed: string): string | null {
  const name = typed.normalize('NFC').replace(/\s+/g, ' ').trim();
  return name.length > 0 && name.length <= FAMILY_NAME_LENGTH && FAMILY_NAME.test(name) ? name : null;
}

/**
 * The sentence with the empty box. The names of both texts stand in the middle of it, and every language has its own order.
 * <LegalText> draws the box and, below it, the two ways to read them.
 */
export function agreement(t: Translator): readonly LegalBlock[] {
  const words: LegalWord[] = t('account.terms.box', { terms: '<terms>', privacy: '<privacy>' })
    .split(/(<\w+>)/)
    .filter(Boolean)
    .map((text) =>
      text === '<terms>'
        ? { text: t('account.terms.terms'), document: 'terms-of-use' }
        : text === '<privacy>'
          ? { text: t('account.terms.privacy'), document: 'privacy-notice' }
          : { text },
    );
  return [{ kind: 'list', style: 'boxes', items: [words] }];
}

// ---------------------------------------------------------------- the phones of the family

export interface PhonesOfOne {
  member: MemberInfo;
  phones: readonly DeviceSession[];
}
/** Person by person. Whoever holds this phone comes first, and this phone is the first of theirs; the others as they sit at the table. */
export function phonesOf(sessions: readonly DeviceSession[], members: readonly MemberInfo[]): PhonesOfOne[] {
  const mine = sessions.find((one) => one.current)?.playerId;
  const newest = (a: DeviceSession, b: DeviceSession): number =>
    Number(b.current) - Number(a.current) || b.lastDay.localeCompare(a.lastDay) || b.createdAt - a.createdAt;
  return members
    .map((member) => ({ member, phones: sessions.filter((one) => one.playerId === member.playerId).sort(newest) }))
    .filter(({ phones }) => phones.length > 0)
    .sort((a, b) => Number(b.member.playerId === mine) - Number(a.member.playerId === mine));
}

// ---------------------------------------------------------------- leaving

/** The last grown-up takes the whole family along. With another one it is only the own part, and the words name the condition for it. */
export const farewellText = (family: FamilyInfo | null, me: string | null): 'family' | 'me' =>
  family?.members.some((one) => one.role === 'adult' && one.playerId !== me) ? 'me' : 'family';

/** So long the server waits before it deletes a grown-up: GRACE_MS in apps/server/src/services/farewell.ts. */
const DAYS_TO_THINK = 14;
interface Clock {
  now: number;
  tz: number;
}
/** The day on which everything would be gone. */
export const lastDayFrom = ({ now, tz }: Clock): string => dayKey({ now: now + DAYS_TO_THINK * DAY, tz });
export const dayOf = (at: number, tz: number): string => dayKey({ now: at, tz });

// ---------------------------------------------------------------- what we have

/** One name for every export, so that the next one takes the place of the last one. */
export const FILE = 'family.json';
/** For people, who will open it in an editor. */
export const asFile = (everything: object): Uint8Array => utf8ToBytes(`${JSON.stringify(everything, null, 2)}\n`);

// ---------------------------------------------------------------- name and figure of a child

/** A throw of the dice always changes something, and nobody at the table gets the name of somebody else. */
export function otherName(taken: readonly string[], seed = Math.floor(Math.random() * 2 ** 31)): string {
  for (let next = seed; ; next++) {
    const thrown = nickname(next);
    if (!taken.includes(thrown)) return thrown;
  }
}

/** Only what is different now, so that nothing is taken back that the child has chosen on the own phone meanwhile. null = nothing. */
export function whatChanged(
  kid: Pick<MemberInfo, 'nickname' | 'avatar'>,
  now: Pick<MemberInfo, 'nickname' | 'avatar'>,
): ChangeKidRequest | null {
  const sameLook = (Object.keys(now.avatar) as Array<keyof AvatarLook>).every(
    (part) => now.avatar[part] === kid.avatar[part],
  );
  const patch: ChangeKidRequest = {
    ...(now.nickname === kid.nickname ? {} : { nickname: now.nickname }),
    ...(sameLook ? {} : { avatar: now.avatar }),
  };
  return Object.keys(patch).length > 0 ? patch : null;
}
