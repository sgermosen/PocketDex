import { describe, expect, it } from 'vitest';
import { TIPS } from '../../src/games/drawings/cradle.ts';
import { nursery, THICK, WIDEST } from '../../src/games/nursery.ts';
import { roomOf } from '../../src/games/room.ts';

const PHONES = {
  'the smallest phone': { width: 320, height: 568, above: 20, below: 0 },
  'a small phone with a bar below': { width: 360, height: 640, above: 24, below: 48 },
  'a usual phone': { width: 390, height: 844, above: 47, below: 34 },
  'a tablet': { width: 820, height: 1180, above: 24, below: 20 },
};

describe.each(Object.entries(PHONES))('the nursery on %s', (_, phone) => {
  const room = roomOf({ origin: { x: 0, y: 0 }, ...phone });
  const { cradle, cord, pivot, star, stars, cushion, cushions } = nursery(11, room);

  it('hangs a cradle that a hand can hold, with room for the nightcap', () => {
    expect(cradle).toBeGreaterThanOrEqual(100);
    expect(cord).toBeGreaterThanOrEqual((TIPS.y / 48) * cradle);
    const keel = pivot.y + cord + ((43.4 - TIPS.y) / 48) * cradle;
    expect(keel).toBeLessThanOrEqual(room.hands.bottom);
  });

  it('never rocks it out of the picture', () => {
    const angle = (WIDEST * Math.PI) / 180;
    const side = Math.sin(angle) * (cord + cradle * 0.4) + (Math.cos(angle) * cradle) / 2;
    expect(side).toBeLessThanOrEqual(room.width / 2 + 4);
  });

  it('has a star for every swing, side by side', () => {
    expect(stars).toHaveLength(11);
    expect(stars[1]!.x - stars[0]!.x).toBeGreaterThanOrEqual(star * 0.98);
    expect(stars[0]!.x - star / 2).toBeGreaterThanOrEqual(0);
  });

  it('puts one cushion on each side, not below the cradle when it rests', () => {
    const [moon, sun] = cushions;
    expect(moon.x - cushion / 2).toBeGreaterThanOrEqual(0);
    expect(sun.x + cushion / 2).toBeLessThanOrEqual(room.width);
    expect(moon.x + cushion / 2).toBeLessThanOrEqual(pivot.x - cradle * 0.42);
    expect(moon.y + cushion / 2 + THICK).toBeLessThanOrEqual(room.hands.bottom);
  });
});
