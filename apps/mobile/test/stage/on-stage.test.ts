import { describe, expect, it } from 'vitest';
import { frameOf } from '../../src/stage/on-stage.ts';

const phone = { height: 844, top: 135, bottom: 122, head: 64, panel: 120, foot: 84 };
/** Border of the paper and the gap below it. */
const EDGE = 15;

describe('the frame of a screen over the 3D picture', () => {
  it('tells the camera what is covered, in steps that do not follow every line of text', () => {
    expect(frameOf(phone).covers).toEqual({ top: 200, bottom: 360 });
    expect(frameOf({ ...phone, panel: 135 }).covers).toEqual({ top: 200, bottom: 360 });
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
