/** The streets around a home are on no picture that this app makes: a picture can be saved, shown and sent. */
import { afterEach, expect, it, vi } from 'vitest';
import type { ArMode, StageScene } from '../../src/contracts/stage.ts';

vi.mock('../../src/stage/picture', () => ({ takePicture: async () => 'a picture', forgetPicture: async () => {} }));
const { stageApi } = await import('../../src/stage/hooks.ts');
const { director } = await import('../../src/stage/director.ts');
const { roomStore } = await import('../../src/stage/ar/room.ts');

const FRIENDS = [{ key: 'a', speciesId: 'snoozle' }];
const PHOTO: StageScene = { kind: 'photo', creatures: FRIENDS, realm: 'cozy-hollow' };
const GLOBE: StageScene = { kind: 'globe', view: 'overview' };
const before = { stage: director.store.getState(), room: roomStore.getState() };
afterEach(() => {
  director.store.setState(before.stage, true);
  roomStore.setState(before.room, true);
});
const shown = (scene: StageScene, mode: ArMode | null) => {
  director.store.setState({ scene });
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
