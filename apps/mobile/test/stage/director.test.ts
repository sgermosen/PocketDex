import { describe, expect, it, vi } from 'vitest';
import type { StageScene } from '../../src/contracts/stage.ts';
import { CLOSE_MS, createDirector, OPEN_MS, PATIENCE_MS, PAUSE_MS } from '../../src/stage/director.ts';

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

/** The room has a camera and an engine of its own. */
describe('two engines that take turns', () => {
  const inTheRoom = (): ReturnType<typeof createDirector> => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, 2_000);
    director.switchTo('room');
    pass(director, 2_000);
    return director;
  };

  it('closes the curtain, lets one go, waits a moment, and only then brings the other one', () => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, 2_000);
    const { visit } = director.store.getState();
    director.switchTo('room');
    expect(director.store.getState()).toMatchObject({ phase: 'closing', engine: 'stage' });
    pass(director, CLOSE_MS + 16);
    expect(director.store.getState()).toMatchObject({ phase: 'building', engine: 'none', scene: GLOBE });
    pass(director, PAUSE_MS - 48);
    expect(director.store.getState().engine).toBe('none');
    expect(director.ready()).toBe(false);
    pass(director, 64);
    expect(director.store.getState()).toMatchObject({ phase: 'building', engine: 'room', visit: visit + 1 });
    pass(director, 2_000);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'room' });
  });

  it('comes back to the same picture', () => {
    const director = inTheRoom();
    director.switchTo('stage');
    expect(director.store.getState()).toMatchObject({ phase: 'closing', engine: 'room' });
    pass(director, 2_000);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'stage', scene: GLOBE, set: 'globe' });
  });

  it('opens again when it is called back while it closes', () => {
    const director = createDirector();
    director.wish(GLOBE);
    pass(director, 2_000);
    const { visit } = director.store.getState();
    director.switchTo('room');
    pass(director, CLOSE_MS / 2);
    director.switchTo('stage');
    expect(director.store.getState()).toMatchObject({ phase: 'opening', engine: 'stage', visit });
  });

  it('forgets the room when somebody changes his mind in the pause', () => {
    const director = createDirector();
    director.switchTo('room');
    pass(director, CLOSE_MS + 50);
    expect(director.store.getState().engine).toBe('none');
    director.switchTo('stage');
    const engines = new Set<string>();
    director.store.subscribe(({ engine }) => engines.add(engine));
    pass(director, 2_000);
    expect(engines).not.toContain('room');
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'stage' });
  });

  it('works without any wish', () => {
    const director = createDirector();
    director.switchTo('room');
    pass(director, 2_000);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'room' });
  });

  it('does not open the curtain for a scene that changes in between', () => {
    const director = createDirector();
    const wish = director.wish(TITLE);
    pass(director, 2_000);
    director.switchTo('room');
    // the same set with another light: the reason to open again when no engine changes
    wish.change({ kind: 'title', lit: true });
    expect(director.store.getState().phase).toBe('closing');
    pass(director, CLOSE_MS + 50);
    wish.change({ kind: 'title', lit: false });
    expect(director.store.getState()).toMatchObject({ phase: 'building', engine: 'none' });
    wish.change(GLOBE);
    expect(director.store.getState()).toMatchObject({ phase: 'building', engine: 'none' });
  });

  it('remembers what the screens want while the room is open, and builds it afterwards', () => {
    const director = inTheRoom();
    director.wish(TITLE);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'room' });
    director.switchTo('stage');
    pass(director, 2_000);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'stage', scene: TITLE, set: 'title' });
  });

  it('stays with the painted sky when the phone has no 3D view', () => {
    const director = createDirector();
    director.missing();
    director.switchTo('room');
    pass(director, 2_000);
    expect(director.store.getState()).toMatchObject({ phase: 'open', engine: 'stage' });
  });

  it('does not wait for ever for an engine that never draws', () => {
    const director = createDirector();
    director.switchTo('room');
    const quiet = (ms: number): void => {
      for (let left = ms; left > 0; left -= 100) director.step(100, false);
    };
    quiet(1_500);
    // no frame yet: the curtain hides an empty view
    expect(director.store.getState().phase).toBe('building');
    quiet(PATIENCE_MS + 1_000);
    expect(director.store.getState().phase).toBe('open');
  });
});
