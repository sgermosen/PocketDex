import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createHeard } from '../../src/stage/look/heard.ts';

/** A phone whose drawing thread reads its letters late, one after the other. */
function busyPhone() {
  const letters: Array<() => void> = [];
  const read: string[] = [];
  return {
    read,
    tell: (name: string) => void letters.push(() => read.push(name)),
    ask: () => new Promise<void>((answer) => letters.push(answer)),
    refuse: () => new Promise<void>((_, no) => letters.push(() => no(new Error('no')))),
    async readsOne(): Promise<void> {
      letters.shift()?.();
      await new Promise((later) => setTimeout(later));
    },
  };
}

describe('a material that is new', () => {
  it('can be used only when the engine has read about it', async () => {
    const phone = busyPhone();
    const heard = createHeard(phone.ask);
    phone.tell('glow');
    void heard.told(['glow']);
    expect(heard.knows('glow')).toBe(false);
    await phone.readsOne();
    // it was read, but we cannot know that yet
    expect(phone.read).toEqual(['glow']);
    expect(heard.knows('glow')).toBe(false);
    await phone.readsOne();
    expect(heard.knows('glow')).toBe(true);
  });

  it('is announced to everybody who waits, once for each letter', async () => {
    const phone = busyPhone();
    const heard = createHeard(phone.ask);
    const seen: number[] = [];
    const stop = heard.onChange(() => seen.push(heard.count()));
    void heard.told(['sky', 'glass']);
    void heard.told(['glow']);
    await phone.readsOne();
    await phone.readsOne();
    expect(seen).toEqual([2, 3]);
    stop();
    void heard.told(['ring']);
    await phone.readsOne();
    expect(seen).toEqual([2, 3]);
    expect(heard.knows('ring')).toBe(true);
  });

  it('is known as well when the phone answers with no', async () => {
    const phone = busyPhone();
    const heard = createHeard(phone.refuse);
    void heard.told(['glow']);
    await phone.readsOne();
    expect(heard.knows('glow')).toBe(true);
  });
});

/** `spriteMaterial` is null for a moment. A component that does not listen with `useSprites` would never see the material appear. */
describe('every picture made of a sprite', () => {
  const stage = join(import.meta.dirname, '../../src/stage');
  const files = readdirSync(stage, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
  const users = files.filter((file) => readFileSync(join(stage, file), 'utf8').includes('spriteMaterial('));

  it('listens where it asks', () => {
    expect(users.length).toBeGreaterThan(5);
    for (const file of users) {
      // one piece for each component or helper of the file
      for (const piece of readFileSync(join(stage, file), 'utf8').split(/^(?:export )?function /m)) {
        const asks = piece.match(/spriteMaterial\(/g)?.length ?? 0;
        const listens = piece.match(/\w+ && spriteMaterial\(/g)?.length ?? 0;
        expect(listens, `${file}: write "ready && spriteMaterial(...)"`).toBe(asks);
        if (asks > 0)
          expect(piece, `${file}: ready comes from useSprites in the same component`).toContain('useSprites([');
      }
    }
  });
});
