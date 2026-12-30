import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepGoing, tick } from '../../src/stage/clock.ts';
import { CLOSE_MS, director, OPEN_MS, PAUSE_MS } from '../../src/stage/director.ts';

describe('time on stage without an engine that draws', () => {
  let away = false;
  let stop = (): void => undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    away = false;
    stop = keepGoing(() => away);
    // the engine has drawn, and draws no more
    vi.advanceTimersByTime(1_000);
  });
  afterEach(() => {
    away = false;
    director.switchTo('stage');
    vi.advanceTimersByTime(20_000);
    stop();
    vi.useRealTimers();
  });

  it('closes the curtain and lets the engines change places', () => {
    director.switchTo('room');
    vi.advanceTimersByTime(CLOSE_MS + PAUSE_MS + 400);
    expect(director.store.getState().engine).toBe('room');
  });

  it('builds no engine in the background: whoever comes back finds the curtain where it was', () => {
    director.switchTo('room');
    vi.advanceTimersByTime(8_000 + OPEN_MS);
    expect(director.store.getState()).toMatchObject({ engine: 'room', phase: 'open' });

    away = true;
    director.switchTo('stage');
    vi.advanceTimersByTime(30_000);
    expect(director.store.getState()).toMatchObject({ engine: 'room', phase: 'closing' });

    away = false;
    vi.advanceTimersByTime(100);
    expect(director.store.getState().engine, 'half a minute is no jump').toBe('room');
    vi.advanceTimersByTime(CLOSE_MS + PAUSE_MS + 400);
    expect(director.store.getState().engine).toBe('stage');
  });

  it('is silent while an engine gives the beat', () => {
    director.switchTo('room');
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(16);
      tick({ dt: 0.001 });
    }
    // twenty short frames are twenty milliseconds
    expect(director.store.getState().phase).toBe('closing');
  });
});
