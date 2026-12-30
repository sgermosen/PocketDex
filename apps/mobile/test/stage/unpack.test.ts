import { describe, expect, it, vi } from 'vitest';
import { createUnpacker } from '../../src/stage/files/unpack.ts';

const LAMP = 7;
const TULIP = 8;

/** A phone whose disk takes its time. */
function phone() {
  const waiting: { module: number; finish: () => void; fail: () => void }[] = [];
  const copyOut = vi.fn(
    (module: number) =>
      new Promise<string>((resolve, reject) => {
        const nr = copyOut.mock.calls.length;
        waiting.push({
          module,
          finish: () => resolve(`file:///cache/${module}-${nr}.glb`),
          fail: () => reject(new Error('The disk is full')),
        });
      }),
  );
  return { copyOut, waiting, unpacker: createUnpacker(copyOut) };
}

describe('models of the app on an Android phone', () => {
  it('two equal things in the same moment wait for one copy, and the engine never sees the file of the app itself', async () => {
    const { copyOut, waiting, unpacker } = phone();
    expect(unpacker.now(LAMP)).toBeNull();
    const both = [unpacker.unpack(LAMP), unpacker.unpack(LAMP)];
    expect(copyOut).toHaveBeenCalledTimes(1);
    // half of the file is there: still nothing for the engine
    expect(unpacker.now(LAMP)).toBeNull();
    waiting[0]?.finish();
    const [first, second] = await Promise.all(both);
    expect(first).toEqual({ uri: 'file:///cache/7-1.glb' });
    expect(second).toBe(first);
    expect(unpacker.now(LAMP)).toBe(first);
    await unpacker.unpack(LAMP);
    expect(copyOut).toHaveBeenCalledTimes(1);
  });

  it('every model has a copy of its own', async () => {
    const { waiting, unpacker } = phone();
    const both = [unpacker.unpack(LAMP), unpacker.unpack(TULIP)];
    for (const one of waiting) one.finish();
    expect(await Promise.all(both)).toEqual([{ uri: 'file:///cache/7-1.glb' }, { uri: 'file:///cache/8-2.glb' }]);
  });

  it('a copy that was swept away is made again', async () => {
    const { copyOut, waiting, unpacker } = phone();
    const first = unpacker.unpack(LAMP);
    waiting[0]?.finish();
    await first;
    expect(unpacker.forget(LAMP)).toBe(true);
    expect(unpacker.now(LAMP)).toBeNull();
    const second = unpacker.unpack(LAMP);
    waiting[1]?.finish();
    expect(await second).toEqual({ uri: 'file:///cache/7-2.glb' });
    expect(copyOut).toHaveBeenCalledTimes(2);
  });

  it('a full disk is told to whoever asked, and does not spoil the model for ever', async () => {
    const { waiting, unpacker } = phone();
    const first = unpacker.unpack(LAMP);
    waiting[0]?.fail();
    await expect(first).rejects.toThrow('full');
    expect(unpacker.forget(LAMP)).toBe(false);
    const second = unpacker.unpack(LAMP);
    waiting[1]?.finish();
    expect(await second).toEqual({ uri: 'file:///cache/7-2.glb' });
  });

  it('files of the disk and addresses are left alone', async () => {
    const { copyOut, unpacker } = phone();
    const pack = { uri: 'file:///documents/pack/soxolo.glb' };
    expect(unpacker.now(pack)).toBe(pack);
    expect(await unpacker.unpack(pack)).toBe(pack);
    expect(unpacker.forget(pack)).toBe(false);
    expect(copyOut).not.toHaveBeenCalled();
  });
});

it('a browser and an iPhone read the files of the app where they are', () => {
  const unpacker = createUnpacker(null);
  expect(unpacker.now(LAMP)).toBe(LAMP);
  expect(unpacker.forget(LAMP)).toBe(false);
});
