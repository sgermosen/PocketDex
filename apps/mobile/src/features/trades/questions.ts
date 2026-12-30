/** Questions that wait for a grown-up. Nothing here knows React. */
import type { ApprovalInfo, FamilyInfo } from '@game/core';

/** gone = the other grown-up was quicker. */
export type Said = 'yes' | 'no' | 'gone';
export interface Answered {
  question: ApprovalInfo;
  said: Said;
}

/** Oldest first. One that was answered here keeps its place until the page is left, so that no other card slides under a finger. */
export function cardsOf(
  open: readonly ApprovalInfo[],
  answered: readonly Answered[],
): (Partial<Answered> & Pick<Answered, 'question'>)[] {
  const done = new Set(answered.map(({ question }) => question.id));
  return [...open.filter(({ id }) => !done.has(id)).map((question) => ({ question })), ...answered].sort(
    (a, b) => a.question.createdAt - b.question.createdAt,
  );
}

/** Somebody from the own table is known. Everybody else has to be known by the grown-up. */
export const isStranger = ({ other }: ApprovalInfo, family: Pick<FamilyInfo, 'members'> | null): boolean =>
  !!other && !family?.members.some(({ playerId }) => playerId === other.playerId);
