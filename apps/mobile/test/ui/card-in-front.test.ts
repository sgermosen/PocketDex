import { describe, expect, it } from 'vitest';
import { cardInFront } from '../../src/ui/surfaces/card-in-front.ts';

const CARDS = 8;
const row = (at: number, window: number, inner = window * CARDS) => ({ at, window, inner });

describe('the card in front of a row', () => {
  it('is the one that covers most of the window', () => {
    expect(cardInFront(row(0, 390), 390, CARDS)).toBe(0);
    expect(cardInFront(row(1170, 390), 390, CARDS)).toBe(3);
    expect(cardInFront(row(1364, 390), 390, CARDS), 'nearly half a card on').toBe(3);
    expect(cardInFront(row(1366, 390), 390, CARDS)).toBe(4);
  });

  it('is never one that is not there: an iPhone lets the row swing over its ends', () => {
    expect(cardInFront(row(-60, 390), 390, CARDS)).toBe(0);
    expect(cardInFront(row(2790 + 300, 390), 390, CARDS)).toBe(7);
  });

  it('is not known on a page that sleeps, and before the first size has come', () => {
    expect(cardInFront(row(0, 0), 390, CARDS)).toBeNull();
    expect(cardInFront(row(0, 0), 0, CARDS)).toBeNull();
    expect(cardInFront(row(0, 390), 390, 0)).toBeNull();
  });

  // written down while a slow browser unfolded a phone at the eighth card: it went back to the seventh, and the voice said another sentence
  it('is not known while a phone unfolds', () => {
    expect(cardInFront(row(1968, 592, 2560), 320, CARDS), 'the window is wide already, the cards are not').toBeNull();
    expect(cardInFront(row(1968, 592, 2560), 592, CARDS), 'an old word that comes late').toBeNull();
    expect(cardInFront(row(3552, 390, 4736), 390, CARDS), 'and when it is closed again').toBeNull();
    expect(cardInFront(row(4144, 592), 592, CARDS), 'now all of them speak of the same row').toBe(7);
  });

  it('is known although one says whole points and the other one fractions', () => {
    expect(cardInFront(row(1171.4, 390, 3123), 390.4, CARDS)).toBe(3);
  });

  it('is right for every card whenever it is known, however little the width has changed', () => {
    for (let before = 300; before <= 900; before += 7)
      for (let now = 300; now <= 900; now += 7)
        for (let card = 0; card < CARDS; card++) {
          const inner = before * CARDS;
          const at = Math.min(card * before, Math.max(0, inner - now));
          const said = cardInFront({ at, window: now, inner }, now, CARDS);
          if (said !== null) expect(said, `card ${card}, from ${before} to ${now}`).toBe(card);
        }
  });
});
