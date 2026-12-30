import { describe, expect, it, vi } from 'vitest';
import type { StageScene } from '../../src/contracts/stage.ts';
import { CLOSE_MS, createDirector, OPEN_MS, PATIENCE_MS } from '../../src/stage/director.ts';

const GLOBE: StageScene = { kind: 'globe', view: 'follow' };
const TITLE: StageScene = { kind: 'title', lit: false };
const cue = { type: 'glow' } as never;

/** Lets time pass in frames, as the engine does. */
function pass(director: ReturnType<typeof createDirector>, ms: number): void {
  for (let left = ms; left > 0; left -= 16) director.step(Math.min(16, left));
}

describe('the director of the stage', () => {
  it('closes the curtain, builds the set, and opens when everything is there', () => {
    const director = createDirector();
    expect(director.ready()).toBe(true);
    director.wish(GLOBE);
    expect(director.store.getState().phase).toBe('closing');
    expect(director.ready()).toBe(false);
    pass(director, CLOSE_MS + 16);
    expect(director.store.getState()).toMatchObject({ phase: 'building', scene: GLOBE, set: 'globe' });

    const arrived = director.loading();
    pass(director, 1_000);
    expect(director.store.getState().phase).toBe('building');
    arrived();
    pass(director, 32);
    expect(director.ready()).toBe(true);
    pass(director, OPEN_MS + 16);
    expect(director.store.getState().phase).toBe('open');
  });

  it('shows the newest wish, and goes back to the one before when it ends', () => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, 2_000);
    const title = director.wish(TITLE);
    pass(director, 2_000);
    expect(director.store.getState().scene).toEqual(TITLE);
    title.end();
    pass(director, 2_000);
    expect(director.store.getState().scene).toEqual(GLOBE);
  });

  it('changes details of the same set without a curtain', () => {
    const director = createDirector();
    const wish = director.wish(TITLE);
    pass(director, 2_000);
    wish.change({ kind: 'title', lit: true });
    expect(director.store.getState()).toMatchObject({ phase: 'open', scene: { kind: 'title', lit: true } });
  });

  it('opens without the files that may come later, and knows when the last one is there', () => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, CLOSE_MS + 16);
    const arrived = director.loading(false, 'fence');
    pass(director, 1_000);
    expect(director.ready()).toBe(true);
    expect(director.complete()).toBe(false);
    expect(director.awaited()).toEqual(['fence']);
    // the streets behind the scene are on their way, too, but nobody misses them in this picture
    const later = director.loading(false, 'streets', true);
    arrived();
    expect(director.awaited()).toEqual([]);
    expect(director.complete()).toBe(false);
    later();
    expect(director.complete()).toBe(true);
  });

  it('does not wait for ever for a file that never comes', () => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, CLOSE_MS + 16);
    director.loading();
    pass(director, PATIENCE_MS + 500);
    expect(director.ready()).toBe(true);
  });

  it('keeps an effect until the new set is there, but not for ever', () => {
    const director = createDirector();
    const seen = vi.fn();
    director.onCue(seen);
    director.wish(GLOBE);
    director.cue(cue);
    expect(seen).not.toHaveBeenCalled();
    pass(director, 2_000);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('lets the game go on when the phone cannot show anything', () => {
    const director = createDirector();
    director.wish(GLOBE);
    // the engine breaks in the middle of a scene change: nobody calls step() any more
    director.missing();
    expect(director.ready()).toBe(true);
    director.wish(TITLE);
    expect(director.ready()).toBe(true);
    expect(director.store.getState()).toMatchObject({ phase: 'open', scene: TITLE, next: null });
    expect(() => director.cue(cue)).not.toThrow();
  });
});
