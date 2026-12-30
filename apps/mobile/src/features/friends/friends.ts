/** Who stands where on the page of the friends, and what a picture in front of the camera says. Nothing here knows React. */
import type { FriendInfo } from '@game/core';
import { BALANCE } from '@game/core';
import type { Translator } from '@game/i18n';
import type { LegalBlock, LegalDocument } from '../../contracts/legal.ts';
import { NetError } from '../../contracts/services.ts';
import { codeFromLink, familyCode } from '../../nav/invite.ts';
import { plain } from '../../ui/text/legal.ts';
import { problemText } from '../../ui/text/problem.ts';

export interface Table {
  /** They ask, and a grown-up over there has agreed already. Whoever came first stays first: a new question must not push another one away from under a finger. */
  asking: FriendInfo[];
  /** This player has said yes, and the own grown-up decides. */
  waiting: FriendInfo[];
  /** This side is complete, the other one is not. */
  asked: FriendInfo[];
  close: FriendInfo[];
}
const PLACES = {
  incoming: 'asking',
  waitingParent: 'waiting',
  outgoing: 'asked',
  friend: 'close',
} as const satisfies Record<FriendInfo['status'], keyof Table>;

/** By name and by nothing else: nobody is a better friend than another. The own family sits at a table of its own. */
export function sorted(friends: readonly FriendInfo[], t: Pick<Translator, 'nickname' | 'locale'>): Table {
  const table: Table = { asking: [], waiting: [], asked: [], close: [] };
  for (const friend of friends) if (!friend.family) table[PLACES[friend.status]].push(friend);
  for (const group of [table.waiting, table.asked, table.close])
    group.sort((a, b) => t.nickname(a.nickname).localeCompare(t.nickname(b.nickname), t.locale));
  return table;
}

/** A tablet: there is room for larger faces. */
export const isLarge = (width: number): boolean => width > 700;
/** A very small phone: pictures give way a little, so that no word is pushed out. height = of the free window, between the bars of the phone. */
export const isLow = (height: number): boolean => height < 640;

/** A name may take two lines, but no word of it is torn apart: the longest one is so wide, written as a label. */
const SEAT = 88;
export const BETWEEN_SEATS = 8;
/** How many sit side by side. letters = how much larger than usual they are. */
export const seatsIn = (width: number, letters: number): number =>
  Math.max(1, Math.floor((width + BETWEEN_SEATS) / (SEAT * letters + BETWEEN_SEATS)));

/** A list draws whole rows. */
export function inRows<T>(all: readonly T[], seats: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < all.length; i += seats) rows.push(all.slice(i, i + seats));
  return rows;
}

/** What somebody held in front of the camera, or typed. null = not one of ours. */
export type Read = { code: string } | { family: true } | null;
export function readCode(text: string): Read {
  const code = familyCode(text);
  if (code) return { code };
  return codeFromLink(text) ? { family: true } : null;
}

/** Four and four, as people say it to each other. */
export const inHalves = (code: string): string => `${code.slice(0, 4)} ${code.slice(4)}`;

/**
 * What has become of a letter: the answer of the server, together with what was known before it.
 * both = a grown-up on each side decides; mine, other = only the one on this side, only somebody over there.
 */
export type Outcome = 'relative' | 'already' | 'made' | 'both' | 'mine' | 'other';
export function outcomeOf(answer: FriendInfo, before: readonly FriendInfo[]): Outcome {
  if (answer.family) return 'relative';
  const old = before.find(({ playerId }) => playerId === answer.playerId)?.status;
  if (answer.status === 'friend') return old === 'friend' ? 'already' : 'made';
  if (answer.status === 'outgoing') return 'other';
  // they have asked before, so over there everybody has said yes
  return old === 'incoming' ? 'mine' : 'both';
}

/** Nobody has answered, so the same question may be asked once more. A no stays a no. */
export const mayTryAgain = (error: unknown): boolean =>
  error instanceof NetError && (error.code === 'offline' || error.code === 'timeout' || error.status >= 500);

/** A text of docs/legal for people who read it together: the rules come first, and the line with the day of the text last. */
export function forReading({ blocks, version }: LegalDocument): { title: string; blocks: readonly LegalBlock[] } {
  const [title, ...text] = blocks;
  const isDay = (block: LegalBlock): boolean => block.kind === 'text' && plain(block.words).includes(version);
  return {
    title: title && 'words' in title ? plain(title.words) : '',
    blocks: [...text.filter((block) => !isDay(block)), ...text.filter(isDay)],
  };
}

const { friendsMax, friendRequestsOpen } = BALANCE.limits;
/** Some codes of the server mean something else here than on other pages. */
export function whyNot(t: Translator, error: unknown): string {
  // 503 is a server with too much to do, and says "busy" as well
  const code = error instanceof NetError && error.status !== 503 ? error.code : null;
  switch (code) {
    case 'code':
      return t('friends.find.code');
    case 'invalid':
      return t('friends.find.own');
    case 'busy':
      return t('friends.find.open', { count: friendRequestsOpen });
    case 'lifetimeCap':
      return t('friends.find.full', { count: friendsMax });
    default:
      return problemText(t, error);
  }
}
