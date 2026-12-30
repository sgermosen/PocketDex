import { describe, expect, it, vi } from 'vitest';
import { createLessons } from '../../src/stage/look/lessons.ts';

/** An engine that answers only when the test says so. */
function slowEngine() {
  const learned: string[][] = [];
  const answers: Array<() => void> = [];
  const lessons = createLessons<string>({
    learn: (looks) => void learned.push(Object.keys(looks)),
    heard: () => new Promise((resolve) => answers.push(resolve)),
  });
  const answer = async (): Promise<void> => {
    answers.shift()?.();
    await Promise.resolve();
  };
  return { lessons, learned, answer };
}

describe('materials for the engine', () => {
  it('hands out a name only after the engine has answered', async () => {
    const { lessons, learned, answer } = slowEngine();
    lessons.teach({ glow: 'orange' });
    expect(learned).toEqual([['glow']]);
    expect(lessons.knows('glow')).toBe(false);
    await answer();
    expect(lessons.knows('glow')).toBe(true);
    expect(lessons.knows('ring')).toBe(false);
  });

  it('teaches every name once, however often it is asked for', async () => {
    const { lessons, learned, answer } = slowEngine();
    lessons.teach({ glow: 'orange' });
    lessons.teach({ glow: 'orange' });
    lessons.teach({ glow: 'orange', ring: 'blue' });
    expect(learned).toEqual([['glow'], ['ring']]);
    await answer();
    expect([lessons.knows('glow'), lessons.knows('ring')]).toEqual([true, false]);
    await answer();
    expect(lessons.knows('ring')).toBe(true);
    lessons.teach({ glow: 'orange', ring: 'blue' });
    expect(learned).toHaveLength(2);
  });

  it('tells everybody who waits, and nobody who has left', async () => {
    const { lessons, answer } = slowEngine();
    const [waits, left] = [vi.fn(), vi.fn()];
    lessons.onLearned(waits);
    lessons.onLearned(left)();
    lessons.teach({ glow: 'orange' });
    expect(waits).not.toHaveBeenCalled();
    await answer();
    expect(waits).toHaveBeenCalledTimes(1);
    expect(left).not.toHaveBeenCalled();
  });
});
