/** What the two phones need to know about chairs, codes and faces. No React, no store. */
import type { AgeBand, AvatarLook, DeviceSession, FamilyInfo, MemberInfo, PlayerState } from '@game/core';
import { DEFAULT_AVATAR, FAMILY_CHAIRS, nickname, ONBOARDED_FLAG, Rng, SKIN_TONES } from '@game/core';
import type { GameStore, SessionStore } from '../../contracts/state.ts';
import { rollLook } from '../../ui/game/look.ts';

export type KidBand = Exclude<AgeBand, 'adult'>;

// ---------------------------------------------------------------- which page is right

export type Who = Pick<SessionStore, 'status' | 'role' | 'problem' | 'emailVerified' | 'family'>;

/** For whom the code is: a child, or somebody who brings an own address. */
export type Guest = MemberInfo | 'grownUp';

export type PairStep = 'account' | 'notHere' | 'letter' | 'who' | 'code';
/** The phone of the grown-up. `guest`: somebody has been chosen already. */
export function pairStep(who: Who, guest: Guest | null = null): PairStep {
  const { status, role, problem, emailVerified, family } = who;
  if (status === 'guest') return 'account';
  if (role === 'kid') return 'notHere';
  // nobody is at the other end of this session: signing in again comes first
  if (problem === 'expired') return 'account';
  // a family that has not arrived yet says nothing about the letter either
  if (family && !emailVerified) return 'letter';
  return guest ? 'code' : 'who';
}

export type Answer = 'child' | 'grownUp';
export type JoinStep = 'atTable' | 'seated' | 'who' | Answer;
/**
 * The phone that joins. A child whose session is over comes back to its own chair, so nobody asks who it is.
 * `came`: this phone had no chair yet when somebody opened the page. A grown-up joins on the page of the account and comes back here afterwards.
 */
export function joinStep(
  { status, role, problem }: Omit<Who, 'emailVerified' | 'family'>,
  answer: Answer | null,
  came = false,
): JoinStep {
  if (status === 'guest') return answer ?? 'who';
  if (problem === 'expired' && role === 'kid') return 'child';
  const isFine = problem === null || problem === 'importRefused';
  return came && role === 'adult' && isFine ? 'seated' : 'atTable';
}

// ---------------------------------------------------------------- chairs

export const childrenOf = (family: FamilyInfo | null): MemberInfo[] =>
  family?.members.filter((one) => one.role === 'kid') ?? [];

export function freeChairs(family: FamilyInfo | null): { adults: number; kids: number } {
  const taken = (role: MemberInfo['role']) => family?.members.filter((one) => one.role === role).length ?? 0;
  return {
    adults: Math.max(0, FAMILY_CHAIRS.adult - taken('adult')),
    kids: Math.max(0, FAMILY_CHAIRS.kid - taken('kid')),
  };
}

/** Somebody with this role who was not there before. */
export const newcomer = (
  before: ReadonlySet<string>,
  family: FamilyInfo | null,
  role: MemberInfo['role'],
): MemberInfo | null => family?.members.find((one) => one.role === role && !before.has(one.playerId)) ?? null;

/** The phone that has just joined as this player. Phones that were there before do not count, also when they are used again. */
export function arrived(
  before: readonly DeviceSession[],
  now: readonly DeviceSession[],
  playerId: string,
): DeviceSession | null {
  const known = new Set(before.map((one) => one.id));
  return now.find((one) => one.playerId === playerId && !known.has(one.id)) ?? null;
}

export const phonesOf = (sessions: readonly DeviceSession[], playerId: string): number =>
  sessions.filter((one) => one.playerId === playerId).length;

// ---------------------------------------------------------------- codes

/** Two groups of four: nobody can keep eight letters in mind on the way from one phone to the other. */
export const halves = (code: string): [string, string] => [code.slice(0, 4), code.slice(4)];
/** For the ear: letter by letter, with a breath in the middle. */
export const spelt = (code: string): string =>
  halves(code)
    .map((half) => [...half].join(' '))
    .join(', ');

/** Letters that are easily taken for another one are in no code. Typed ones make the whole word wrong, and nobody would find out why. */
const NEVER = /[^BCDFGHJKMNPQRSTVWXYZ2-9\s-]/i;
export const strayLetter = (typed: string): string | null => NEVER.exec(typed)?.[0].toUpperCase() ?? null;
/** So many letters every code has. */
export const LETTERS = 8;
/** What somebody has typed so far. A space or a dash between the halves is no letter. */
export const lettersIn = (typed: string): number => typed.replace(/[\s-]/g, '').length;

// ---------------------------------------------------------------- names and faces

/** Children grow; the picture of a new keeper does it too. */
const SIZES: Record<KidBand, AvatarLook['body']> = { little: 'small', kid: 'medium', tween: 'medium' };

/**
 * Some face for a child that is not here to choose one. It never has a helper such as a wheelchair, and no hair that may have a reason:
 * a dice that deals out glasses or a headscarf would be a joke about somebody.
 */
export function randomLook(seed: number, ageBand: KidBand): AvatarLook {
  const random = new Rng(seed);
  const tones = Object.keys(SKIN_TONES) as Array<AvatarLook['skin']>;
  const person: AvatarLook = { ...DEFAULT_AVATAR, body: SIZES[ageBand], skin: random.pick(tones), aid: 'none' };
  const roll = (look: AvatarLook): AvatarLook => rollLook(look, () => random.next());
  // one roll always changes everything, so on its own it would never give anybody short brown hair
  return roll(roll(person));
}

/** A name that nobody at this table has yet. */
export function freeName(seed: number, taken: ReadonlySet<string>): string {
  // eleven others at most, and 1600 names
  for (let i = 0; ; i++) {
    const name = nickname(seed + i);
    if (!taken.has(name)) return name;
  }
}

export type Face = Pick<PlayerState['profile'], 'nickname' | 'avatar'>;
const PARTS = Object.keys(DEFAULT_AVATAR) as Array<keyof AvatarLook>;
export const sameLook = (a: AvatarLook, b: AvatarLook): boolean => PARTS.every((part) => a[part] === b[part]);

/** Who has played on this phone without an account and has chosen a face. null = nobody whom somebody would miss. */
export function faceOf({ phase, player }: Pick<GameStore, 'phase' | 'player'>): Face | null {
  if (phase !== 'playing' || !player.guest) return null;
  const { nickname: name, avatar } = player.profile;
  const chosen = (player.flags[ONBOARDED_FLAG] ?? 0) > 0 || !sameLook(avatar, DEFAULT_AVATAR);
  return chosen ? { nickname: name, avatar } : null;
}
export const sameFace = (a: Face, b: Face): boolean => a.nickname === b.nickname && sameLook(a.avatar, b.avatar);

/** Who sits on the chair of this phone. A guest is still here when the connection broke right after the code: the player of the table comes later. */
export const seated = (
  { guest, profile }: Pick<PlayerState, 'guest' | 'profile'>,
  { family, playerId }: Pick<SessionStore, 'family' | 'playerId'>,
): Face => (guest && family?.members.find((one) => one.playerId === playerId)) || profile;

/** There is something on this phone that nobody wants to lose. */
export const hasFound = ({ phase, player }: Pick<GameStore, 'phase' | 'player'>): boolean =>
  phase === 'playing' && player.guest && (Object.keys(player.creatures).length > 0 || player.stats.meters > 0);
