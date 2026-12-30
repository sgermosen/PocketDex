import { describe, expect, it } from 'vitest';
import { paintInOrder } from '../../src/stage/flat/order.ts';

interface Wish {
  world: string;
  at: number;
}
const wish = (at: number, world = 'home'): Wish => ({ world, at });

/** A phone on which the test says when a picture is ready. */
function phone(able = true) {
  const diary: string[] = [];
  const open: Array<() => void> = [];
  const order = paintInOrder<Wish, string>({
    same: (a, b) => a.world === b.world,
    enough: (laid, wanted) => Math.abs(laid.at - wanted.at) <= 40,
    paint: ({ world, at }, quick, wanted) =>
      new Promise((done) => {
        const name = `${quick ? 'sketch' : 'picture'} ${world} ${at}`;
        diary.push(`begins ${name}`);
        open.push(() => done(able && wanted() ? name : null));
      }),
    lay: (_, picture) => diary.push(`lays ${picture}`),
    drop: (picture) => diary.push(`drops ${picture}`),
  });
  const ready = async (): Promise<void> => {
    open.shift()!();
    await new Promise((done) => setTimeout(done, 0));
  };
  return { order, ready, diary };
}

describe('the order of the pictures', () => {
  it('begins with a sketch, and paints nothing while what is there is enough', async () => {
    const { order, ready, diary } = phone();
    void order.want(wish(0));
    await ready();
    await ready();
    await order.want(wish(39));
    expect(diary).toEqual([
      'begins sketch home 0',
      'lays sketch home 0',
      'begins picture home 0',
      'lays picture home 0',
    ]);
  });

  it('shows something to somebody who never stands still', async () => {
    const { order, ready, diary } = phone();
    for (const at of [0, 50, 100]) void order.want(wish(at));
    await ready();
    expect(diary).toEqual(['begins sketch home 0', 'lays sketch home 0', 'begins picture home 100']);
    void order.want(wish(200));
    await ready();
    // the old picture stays until the next one is ready, and there is no sketch any more
    expect(diary.slice(3)).toEqual(['lays picture home 100', 'begins picture home 200']);
  });

  it('leaves a world at once, and nothing of it is laid down', async () => {
    const { order, ready, diary } = phone();
    void order.want(wish(0));
    void order.want(wish(0, 'grandma'));
    await ready();
    await ready();
    expect(diary).toEqual([
      'begins sketch home 0',
      'begins sketch grandma 0',
      'lays sketch grandma 0',
      'begins picture grandma 0',
    ]);
    order.forget();
    await ready();
    expect(diary).toHaveLength(4);
  });

  it('does not ask a phone again that cannot do it', async () => {
    const { order, ready, diary } = phone(false);
    void order.want(wish(0));
    await ready();
    await order.want(wish(500));
    expect(diary).toEqual(['begins sketch home 0']);
  });
});
