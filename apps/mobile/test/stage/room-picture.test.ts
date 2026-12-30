/** A photo of the own room begins as a file of the 3D engine. It never stays there, whatever happens in between. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Shot = { success: boolean; url?: string };
const phone = vi.hoisted(() => ({
  asked: [] as unknown[][],
  picked: [] as string[],
  kept: [] as string[],
  answer: (_shot: Shot): void => {},
}));
vi.mock('@shopify/react-native-skia', () => ({ ImageFormat: {}, makeImageFromView: () => null }));
vi.mock('../../src/services/index.ts', () => ({
  services: {
    assets: {
      temporary: async (name: string) => {
        phone.kept.push(name);
        return { uri: `file:///made/${name}` };
      },
    },
  },
}));
vi.mock('../../src/services/phone/files.ts', () => ({
  pickUp: async (path: string) => {
    phone.picked.push(path);
    return new Uint8Array(1);
  },
}));
vi.mock('../../src/services/phone/leftovers.ts', () => ({ ROOM_PICTURE: 'stage-room' }));
vi.mock('../../src/stage/director.ts', () => ({ director: { store: { getState: () => ({ engine: 'room' }) } } }));

const { setPictureRefs, takePicture } = await import('../../src/stage/picture.native.ts');
const FILE = '/storage/emulated/0/Android/data/a.game/files/Pictures/stage-room.jpg';

beforeEach(() => {
  vi.useFakeTimers();
  phone.asked = [];
  phone.picked = [];
  phone.kept = [];
  const takeScreenshot = (...how: unknown[]) => {
    phone.asked.push(how);
    return new Promise<Shot>((done) => {
      phone.answer = done;
    });
  };
  setPictureRefs({ view: { current: {} }, navigator: { current: { sceneNavigator: { takeScreenshot } } } });
});
afterEach(() => void vi.useRealTimers());

it('is asked for without the gallery of the phone, and picked up at once', async () => {
  const picture = takePicture();
  phone.answer({ success: true, url: FILE });
  expect(await picture).toBe('file:///made/stage-picture.jpg');
  expect(phone.asked).toEqual([['stage-room', false]]);
  expect(phone.picked).toEqual([FILE]);
  expect(vi.getTimerCount()).toBe(0);
});

it('is no picture when the engine cannot do it', async () => {
  const picture = takePicture();
  phone.answer({ success: false });
  expect(await picture).toBeNull();
  expect(phone.kept).toEqual([]);
});

it('locks nobody in when the camera has closed and never answers, and what comes too late is taken away unseen', async () => {
  const picture = takePicture();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await picture).toBeNull();
  phone.answer({ success: true, url: FILE });
  await vi.advanceTimersByTimeAsync(1);
  expect(phone.picked).toEqual([FILE]);
  expect(phone.kept).toEqual([]);
});
