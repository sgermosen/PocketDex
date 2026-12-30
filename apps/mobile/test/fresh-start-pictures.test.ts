import { describe, expect, it, vi } from 'vitest';
import { FILE as FAMILY } from '../src/features/account/account.ts';
import type { Parts } from '../src/services/assemble.ts';

vi.stubGlobal('__DEV__', true);
vi.mock('../src/generated/assets.ts', () => ({ MODELS: {}, IMAGES: {}, SOUNDS: {}, MODEL_INFO: {} }));
const { assemble } = await import('../src/services/assemble.ts');

describe('an app that was closed in the middle of a photo, or while the family was saving its data', () => {
  it('throws the picture and the file away when it is opened again', async () => {
    const gone: string[] = [];
    const nothing = async (): Promise<null> => null;
    const { backstage } = assemble({
      clock: { now: () => 0, tz: () => 0 },
      device: { platform: 'android', version: '1' },
      secure: { get: nothing, set: nothing, remove: nothing },
      local: { get: nothing, set: nothing, remove: nothing },
      packFiles: { has: () => false, list: () => [] },
      random: (count: number) => new Uint8Array(count),
      audio: () => ({}),
      temporary: async () => 1,
      discard: async (name: string) => void gone.push(name),
    } as unknown as Parts);
    await backstage.openAssets();
    expect(gone).toEqual(['photo.jpg', 'stage-picture.jpg', FAMILY]);
  });
});
