import { beforeEach, expect, it, vi } from 'vitest';
import { nudge } from '../../src/games/parts/nudge.ts';

const phone = vi.hoisted(() => ({ now: 1_000_000, play: vi.fn() }));
vi.mock('../../src/services/index.ts', () => ({
  services: { clock: { now: () => phone.now }, haptics: { play: phone.play } },
}));

beforeEach(() => {
  phone.now += 10_000;
  phone.play.mockClear();
});

it('is one touch in the hand when two things happen at the same moment', () => {
  nudge('light');
  nudge('soft');
  phone.now += 79;
  nudge('tick');
  expect(phone.play.mock.calls).toEqual([['light']]);
  phone.now += 1;
  nudge('soft');
  expect(phone.play.mock.calls).toEqual([['light'], ['soft']]);
});

it('goes on after somebody has set the clock of the phone back', () => {
  nudge('soft');
  phone.now -= 3_600_000;
  nudge('soft');
  expect(phone.play).toHaveBeenCalledTimes(2);
  phone.now += 3_600_000;
});
