import { describe, expect, it } from 'vitest';
import { coveredBeside, drawingOf, frameOf } from '../../src/stage/on-stage.ts';

const phone = { height: 844, top: 135, bottom: 122, head: 64, panel: 120, foot: 84 };
/** Border of the paper and the gap below it. */
const EDGE = 15;

describe('the frame of a screen over the 3D picture', () => {
  it('tells the camera what is covered, in steps that do not follow every line of text', () => {
    expect(frameOf(phone).covers).toEqual({ top: 200, bottom: 360 });
    expect(frameOf({ ...phone, panel: 135 }).covers).toEqual({ top: 200, bottom: 360 });
  });

  it('gives the picture everything up to the edge where nobody talks', () => {
    expect(frameOf({ ...phone, head: 0 }).covers.top).toBe(135);
    // the first friend at the door of the smallest phone, above the rules, the question and both answers
    const door = { height: 568, top: 8, bottom: 16, head: 0, panel: 0, foot: 448 };
    expect(frameOf(door).covers).toEqual({ top: 8, bottom: 480 });
  });

  it('leaves half of what is free to the picture, however long the panel is', () => {
    const { panelMost } = frameOf({ ...phone, panel: 900 });
    expect(panelMost).toBe(205);
    expect(844 - 135 - 64 - panelMost - EDGE - 84 - 122).toBeGreaterThanOrEqual(panelMost + EDGE - 1);
    expect(frameOf({ height: 1180, top: 104, bottom: 90, head: 0, panel: 0, foot: 0 }).panelMost).toBe(478);
  });

  it('keeps a panel readable on the smallest phone, and 90 points of the picture under everything that the shell can show', () => {
    // HUD, title, a big button and the tab bar, as measured by e2e/on-stage.spec.ts
    const small = { height: 568, top: 88, bottom: 94, head: 72, panel: 200, foot: 80 };
    const { panelMost } = frameOf(small);
    expect(panelMost).toBe(128);
    expect(568 - 88 - 72 - panelMost - EDGE - 80 - 94).toBeGreaterThanOrEqual(90);
  });
});

describe('round buttons beside the 3D picture', () => {
  it('make the camera step aside only where a second column would lie on the friend', () => {
    expect(coveredBeside(0, false)).toEqual({});
    expect(coveredBeside(72, false)).toEqual({});
    expect(coveredBeside(136, false)).toEqual({ right: 136 });
    expect(coveredBeside(136, true)).toEqual({ left: 136 });
  });
});

describe('a drawing where the 3D picture would be', () => {
  const own = { width: 200, height: 200 };
  /** Left and right edge on the screen. */
  const edges = (room: { width: number; height: number }, beside: number): [number, number] => {
    const { scale, shift } = drawingOf({ room, own, beside });
    const middle = room.width / 2 - shift;
    return [middle - (own.width * scale) / 2, middle + (own.width * scale) / 2];
  };

  it('stands in the middle, as large as it is meant', () => {
    expect(drawingOf({ room: { width: 390, height: 400 }, own, beside: 72 })).toEqual({ scale: 1, shift: 0 });
    // as wide as the whole screen and nothing beside it
    expect(drawingOf({ room: { width: 320, height: 400 }, own: { width: 320, height: 200 }, beside: 0 }).scale).toBe(1);
  });

  it('is smaller when the middle is low, and stays away when nobody could see what it is', () => {
    expect(drawingOf({ room: { width: 390, height: 116 }, own, beside: 0 })).toEqual({ scale: 0.5, shift: 0 });
    expect(drawingOf({ room: { width: 390, height: 40 }, own, beside: 0 }).scale).toBe(0);
  });

  it('makes room for the round buttons of the smallest phone', () => {
    // one, two and three columns of them, as measured by e2e/on-stage.spec.ts
    for (const [height, beside] of [
      [270, 72],
      [196, 136],
      [90, 200],
    ] as const) {
      const [left, right] = edges({ width: 320, height }, beside);
      expect(left).toBeGreaterThanOrEqual(8);
      expect(right).toBeLessThanOrEqual(320 - beside - 8);
    }
  });
});
