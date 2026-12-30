/** The streets around a home are on no picture that this app makes: a picture can be saved, shown and sent. */
import { afterEach, expect, it, vi } from 'vitest';
import type { ArMode, StageScene } from '../../src/contracts/stage.ts';

vi.mock('../../src/stage/picture', () => ({ takePicture: async () => 'a picture', forgetPicture: async () => {} }));
const { stageApi, WHOLE_MS } = await import('../../src/stage/hooks.ts');
const { director } = await import('../../src/stage/director.ts');
const { roomStore } = await import('../../src/stage/ar/room.ts');

const FRIENDS = [{ key: 'a', speciesId: 'snoozle' }];
const PHOTO: StageScene = { kind: 'photo', creatures: FRIENDS, realm: 'cozy-hollow' };
const GLOBE: StageScene = { kind: 'globe', view: 'overview' };
const before = { stage: director.store.getState(), room: roomStore.getState() };
afterEach(() => {
  vi.useRealTimers();
  director.store.setState(before.stage, true);
  roomStore.setState(before.room, true);
});
const shown = (scene: StageScene, mode: ArMode | null) => {
  director.store.setState({ scene, phase: 'open' });
  roomStore.setState({ mode });
  return stageApi.snapshot();
};

it('friends are on it, in front of a globe and in the own room', async () => {
  expect(await shown(PHOTO, null)).toBe('a picture');
  expect(await shown(PHOTO, { mode: 'photo', creatures: FRIENDS })).toBe('a picture');
});

it('the globe is not, on the table, on the screen, and also not while its curtain closes behind the photo spot', async () => {
  expect(await shown(GLOBE, { mode: 'tabletop' })).toBeNull();
  expect(await shown(PHOTO, { mode: 'tabletop' })).toBeNull();
  expect(await shown(GLOBE, null)).toBeNull();
});

it('nobody is photographed behind a curtain that still opens, and nobody is missing', async () => {
  vi.useFakeTimers();
  const arrived = director.loading(false, 'a friend');
  director.store.setState({ scene: PHOTO, phase: 'opening' });
  const seen = vi.fn();
  void stageApi.snapshot().then(seen);
  await vi.advanceTimersByTimeAsync(500);
  director.store.setState({ phase: 'open' });
  await vi.advanceTimersByTimeAsync(500);
  expect(seen).not.toHaveBeenCalled();
  arrived();
  await vi.advanceTimersByTimeAsync(100);
  expect(seen).toHaveBeenCalledWith('a picture');
});

it('a friend who never arrives keeps nobody waiting for ever', async () => {
  vi.useFakeTimers();
  const forget = director.loading(false, 'a friend');
  const asked = shown(PHOTO, null);
  await vi.advanceTimersByTimeAsync(WHOLE_MS);
  expect(await asked).toBe('a picture');
  forget();
});
