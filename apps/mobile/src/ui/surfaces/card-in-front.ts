/** What a row of cards tells when it has moved: where it stands, how wide its window is, and how wide all of its cards are together. */
export interface RowOfCards {
  at: number;
  window: number;
  inner: number;
}

/**
 * Which card stands in front, or null = this tells nothing about it: a page that fell asleep while its cards still moved has no width and
 * stands at 0, and a phone that somebody unfolds pushes the row around before its cards have their new width. width = of a card as it is drawn. Pure.
 */
export function cardInFront({ at, window, inner }: RowOfCards, width: number, cards: number): number | null {
  if (width <= 0 || cards <= 0) return null;
  // one says whole points and the other one fractions of them
  if (Math.abs(window - width) >= 1 || Math.abs(inner - width * cards) >= width / 2) return null;
  return Math.min(cards - 1, Math.max(0, Math.round(at / width)));
}
