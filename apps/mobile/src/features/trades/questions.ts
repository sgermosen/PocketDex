/** Questions that wait for a grown-up. Nothing here knows React. */
import type { ApprovalInfo, FamilyInfo } from '@game/core';

/** gone = it was answered on another phone, or the child has taken it back. */
export type Said = 'yes' | 'no' | 'gone';
/** sending = the answer is on its way. */
export type Answers = Readonly<Record<string, Said | 'sending'>>;
export interface QuestionCard {
  question: ApprovalInfo;
  /** null = it can be answered. */
  said: Said | null;
}

/** Everything that was on the page since it was opened. */
export function withNew(seen: readonly ApprovalInfo[], open: readonly ApprovalInfo[]): readonly ApprovalInfo[] {
  const known = new Set(seen.map(({ id }) => id));
  const more = open.filter(({ id }) => !known.has(id));
  return more.length ? [...seen, ...more] : seen;
}

/** Oldest first. None of them leaves its place while the page is open, so no other card slides under a finger that is on its way. */
export function cardsOf(
  seen: readonly ApprovalInfo[],
  open: readonly ApprovalInfo[],
  answers: Answers,
): QuestionCard[] {
  const waiting = new Set(open.map(({ id }) => id));
  return [...seen]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((question) => {
      const answer = answers[question.id];
      if (answer === 'sending') return { question, said: null };
      return { question, said: answer ?? (waiting.has(question.id) ? null : 'gone') };
    });
}

/** Points for each letter of the usual size. With less than this, the words get the whole width below the pictures. */
const CROWDED = 380;
/** What stands beside the words when a move has one line: the edges of page and card, the Brumigo, the arrow and the face. */
const BESIDE = 218;
/** The longest species in letters of the usual size. No name is torn apart. */
const SPECIES = 95;
/** So much height does a page with one question need, and so much more for each further line and for letters that are twice as large. */
const HIGH = { beside: 510, below: 630 };
const LINE = 22;
const LETTERS = 170;

/** Where the words of a move stand. short = the name and the level in one line with the pictures: the arrow and the face say the rest. */
export type Writing = 'beside' | 'below' | 'short';
/**
 * In the free window of this phone. Both answers have to be seen with the question, and on a low phone they would slip below the edge.
 * letters = how much larger than usual they are, more = lines that only some questions have.
 */
export function writingIn(width: number, height: number, letters: number, more = 0): Writing {
  const roomy = width / letters < CROWDED ? 'below' : 'beside';
  const low = height < HIGH[roomy] + LINE * more + LETTERS * (letters - 1);
  return low && (width - BESIDE) / letters >= SPECIES ? 'short' : roomy;
}

/** Somebody from the own table is known. Everybody else has to be known by the grown-up. */
export const isStranger = ({ other }: ApprovalInfo, family: Pick<FamilyInfo, 'members'> | null): boolean =>
  !!other && !family?.members.some(({ playerId }) => playerId === other.playerId);
