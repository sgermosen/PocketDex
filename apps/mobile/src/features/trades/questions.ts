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

/** Somebody from the own table is known. Everybody else has to be known by the grown-up. */
export const isStranger = ({ other }: ApprovalInfo, family: Pick<FamilyInfo, 'members'> | null): boolean =>
  !!other && !family?.members.some(({ playerId }) => playerId === other.playerId);
