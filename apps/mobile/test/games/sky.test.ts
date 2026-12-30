import { describe, expect, it } from 'vitest';
import type { Bubble } from '../../src/games/models/tickle-bubbles.ts';
import { bubbleAt, sky, touchedBubble } from '../../src/games/sky.ts';
import { LARGE_LETTERS, ROOMS } from './rooms.ts';

const bubble = (id: number, x: number): Bubble => ({ id, born: 0, life: 3, x, cold: false });

describe.each([...ROOMS, ...LARGE_LETTERS])('bubbles on %s', (name, room) => {
  it('rise from below the edge, never fly behind what Wick says or behind the button below it, and never leave the picture at the sides', () => {
    const place = sky(21, false, room);
    for (const x of [0, 0.5, 1]) {
      const one = bubble(3, x);
      const [begins, ends] = [bubbleAt(one, 0, place).y, bubbleAt(one, 3, place).y];
      expect(begins).toBeGreaterThanOrEqual(room.height);
      // there is time to laugh with it
      expect(begins - ends).toBeGreaterThan(name.includes('in letters of') ? place.size * 3 : room.height / 2);
      for (let time = 0; time <= 3; time += 0.1) {
        const at = bubbleAt(one, time, place);
        expect(at.y - place.size / 2).toBeGreaterThanOrEqual(room.head.bottom);
        expect(at.x - place.size / 2).toBeGreaterThanOrEqual(0);
        expect(at.x + place.size / 2).toBeLessThanOrEqual(room.width);
      }
    }
  });

  it('stay in three places side by side with big buttons', () => {
    const { places, size, line, bulb } = sky(12, true, room);
    expect(places).toHaveLength(3);
    expect(size).toBeGreaterThanOrEqual(84);
    expect(places![0]!.x - size / 2).toBeGreaterThanOrEqual(0);
    expect(places![1]!.x - places![0]!.x).toBeGreaterThanOrEqual(size);
    expect(places![2]!.x + size / 2).toBeLessThanOrEqual(room.width);
    // above the small lights
    expect(places![1]!.y + size / 2).toBeLessThanOrEqual(line.y - bulb / 2);
  });

  it('are hit by a finger that comes near, and the nearest one is meant', () => {
    const place = sky(12, false, room);
    const [left, right] = [bubble(0, 0.2), bubble(1, 0.8)];
    const at = bubbleAt(right, 1.5, place);
    expect(touchedBubble([left, right], { x: at.x + 40, y: at.y }, 1.5, place)).toBe(right);
    expect(touchedBubble([left, right], { x: at.x, y: at.y + place.reach + 1 }, 1.5, place)).toBeNull();
    const close = { ...right, id: 2, x: 0.78 };
    const near = bubbleAt(close, 1.5, place);
    expect(touchedBubble([right, close], near, 1.5, place)).toBe(close);
  });

  it('a finger that slides from one to the next pops what laughs and spares the one with a cold', () => {
    const place = sky(12, false, room);
    const [laughs, sneezes] = [bubble(0, 0.2), { ...bubble(1, 0.8), cold: true }];
    const air = [laughs, sneezes];
    expect(touchedBubble(air, bubbleAt(laughs, 1.5, place), 1.5, place, true)).toBe(laughs);
    expect(touchedBubble(air, bubbleAt(sneezes, 1.5, place), 1.5, place, true)).toBeNull();
    expect(touchedBubble(air, bubbleAt(sneezes, 1.5, place), 1.5, place)).toBe(sneezes);
  });
});
