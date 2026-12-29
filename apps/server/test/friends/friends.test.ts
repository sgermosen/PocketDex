/** Two families meet. Four people have to say yes, and until then everybody sees only the own side. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, ask, family, seenBy, sign } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

describe('the way to a friendship', () => {
  it('needs both children and a grown-up on each side', async () => {
    const [one, two] = [await family(world), await family(world)];
    expect((await ask(one.kid, two.kid)).body).toMatchObject({ status: 'waitingParent' });
    await sign(world, one.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('outgoing');
    expect(await seenBy(two.kid, one.kid)).toBe('incoming');
    expect((await accept(two.kid, one.kid)).body).toMatchObject({ status: 'waitingParent' });
    await sign(world, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('friend');
    expect(await seenBy(two.kid, one.kid)).toBe('friend');
  });
});
