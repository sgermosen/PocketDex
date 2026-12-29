import { describe, expect, it } from 'vitest';
import { frameOf } from '../../src/stage/on-stage.ts';

const phone = { height: 844, top: 135, bottom: 122, head: 64, panel: 120, foot: 84 };

describe('the frame of a screen over the 3D picture', () => {
  it('tells the camera what is covered, in steps that do not follow every line of text', () => {
    expect(frameOf(phone).covers).toEqual({ top: 200, bottom: 360 });
    expect(frameOf({ ...phone, panel: 135 }).covers).toEqual({ top: 200, bottom: 360 });
  });

  it('leaves half of what is free to the picture, however long the panel is', () => {
    const { panelMost } = frameOf({ ...phone, panel: 900 });
    expect(panelMost).toBe(220);
    expect(844 - 135 - 64 - panelMost - 84 - 122).toBeGreaterThan(200);
    expect(frameOf({ height: 1180, top: 104, bottom: 90, head: 0, panel: 0, foot: 0 }).panelMost).toBe(493);
  });

  it('keeps a panel readable on the smallest phone, and still something of the picture', () => {
    const small = { height: 568, top: 88, bottom: 94, head: 64, panel: 200, foot: 84 };
    const { panelMost } = frameOf(small);
    expect(panelMost).toBe(140);
    expect(568 - 88 - 64 - panelMost - 84 - 94).toBeGreaterThan(90);
  });
});
