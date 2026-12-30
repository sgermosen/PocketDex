import { beforeEach, describe, expect, it } from 'vitest';
import { createHidden } from '../../src/nav/hidden.ts';
import { settled } from '../support/time.ts';

describe('the curtain before a window with a secret in it', () => {
  let told: boolean[];
  /** The phone does what it was told. */
  let answers: Array<() => void>;
  /** The app is in front again, and what was covered has gone from the window. */
  let gone: Array<() => void>;
  let secret: ReturnType<typeof createHidden>;
  const all = async (waiting: Array<() => void>): Promise<void> => {
    for (const go of waiting.splice(0)) go();
    await settled();
  };

  beforeEach(() => {
    told = [];
    answers = [];
    gone = [];
    secret = createHidden({
      set(on) {
        told.push(on);
        return new Promise<void>((done) => answers.push(done));
      },
      gone: () => new Promise((done) => gone.push(done)),
    });
  });

  it('is closed before anything may be drawn', async () => {
    let drawn = false;
    void secret.wish().done.then(() => {
      drawn = true;
    });
    await settled();
    expect(told).toEqual([true]);
    expect(drawn).toBe(false);
    await all(answers);
    expect(drawn).toBe(true);
  });

  it('opens only when nothing of it can be seen any more, however long the app is away', async () => {
    void secret.wish().end();
    await all(answers);
    expect(told).toEqual([true]);
    await all(gone);
    expect(told).toEqual([true, false]);
  });

  it('stays closed for somebody who opens the page again in the meantime', async () => {
    void secret.wish().end();
    await all(answers);
    const again = secret.wish();
    let drawn = false;
    void again.done.then(() => {
      drawn = true;
    });
    await all(gone);
    expect(told).toEqual([true, true]);
    // the answer from before was about a window that Android may have made anew since then
    expect(drawn).toBe(false);
    await all(answers);
    expect(drawn).toBe(true);
    void again.end();
    await all(gone);
    expect(told).toEqual([true, true, false]);
  });

  it('stays closed until the last of two pages has gone', async () => {
    const one = secret.wish();
    const two = secret.wish();
    void one.end();
    await all(gone);
    expect(told).not.toContain(false);
    void two.end();
    await all(gone);
    expect(told.at(-1)).toBe(false);
  });

  it('opens once when it is let go twice', async () => {
    const wish = secret.wish();
    void wish.end();
    void wish.end();
    await all(gone);
    expect(told).toEqual([true, false]);
  });

  it('is closed again for the next one, after it was opened', async () => {
    void secret.wish().end();
    await all(gone);
    let drawn = false;
    void secret.wish().done.then(() => {
      drawn = true;
    });
    await settled();
    expect(told).toEqual([true, false, true]);
    expect(drawn).toBe(false);
    await all(answers);
    expect(drawn).toBe(true);
  });
});
