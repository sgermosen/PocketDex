import { describe, expect, it } from 'vitest';
import { createArrivals, KEEPER, nameOf } from '../../src/stage/actors/arrivals.ts';

const snoozle = { key: 'a', speciesId: 'snoozle' };

describe('who has come to the stage', () => {
  it('is nobody before the first model stands there', () => {
    expect(createArrivals().hasOneOf([nameOf(snoozle)], 0)).toBe(false);
  });

  it('is enough with one of them, and begins again with the next scene', () => {
    const { arrived, hasOneOf } = createArrivals();
    arrived(nameOf(snoozle), 1);
    arrived(KEEPER, 1);
    expect(hasOneOf(['somebody:else', nameOf(snoozle)], 1)).toBe(true);
    expect(hasOneOf([KEEPER], 1)).toBe(true);
    expect(hasOneOf([KEEPER], 2)).toBe(false);
    arrived('b:soxolo', 2);
    expect(hasOneOf([nameOf(snoozle)], 2)).toBe(false);
  });

  it('is somebody else after a Glow-Up, although the friend is the same', () => {
    const { arrived, hasOneOf } = createArrivals();
    arrived(nameOf(snoozle), 1);
    expect(hasOneOf([nameOf({ ...snoozle, speciesId: 'grandoze' })], 1)).toBe(false);
  });

  it('tells nobody twice', () => {
    const { store, arrived } = createArrivals();
    let news = 0;
    store.subscribe(() => news++);
    arrived(KEEPER, 1);
    arrived(KEEPER, 1);
    expect(news).toBe(1);
  });
});
