import { describe, expect, it } from 'vitest';
import { breathing, WORD } from '../../src/games/breathing.ts';
import { ROOMS } from './rooms.ts';

describe.each(ROOMS)('the lantern that breathes on %s', (_, room) => {
  const { pad, padSize, lights, small, large, tag, out } = breathing(room);
  const { middle, hands, width } = room;

  it('grows so much that everybody sees it, and stays in the picture', () => {
    expect(large / small).toBeGreaterThan(1.2);
    expect(middle.x - large).toBeGreaterThanOrEqual(8);
    expect(middle.x + large).toBeLessThanOrEqual(width - 8);
  });

  it('never covers the lights with its word, and the word never hides the friend', () => {
    const word = { top: middle.y + large + out - tag, bottom: middle.y + large + out };
    expect(word.bottom).toBeLessThan(pad.y - lights.radius - lights.size / 2);
    expect(word.top).toBeGreaterThan(middle.y + large * 0.5);
  });

  it('has room on its tag for the word, also with the largest letters of a phone', () => {
    const line = WORD.line * Math.max(1, room.scale) * WORD.grows;
    expect(line).toBeLessThanOrEqual(tag - WORD.edge * 2);
  });

  it('has a pad for a whole hand at the lower edge', () => {
    expect(padSize).toBeGreaterThanOrEqual(90);
    expect(pad.y + padSize / 2).toBeLessThanOrEqual(hands.bottom);
  });
});
