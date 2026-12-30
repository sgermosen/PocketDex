import type { AtlasPack } from '@game/core';
import { describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../src/contracts/services.ts';
import type { DeviceStore } from '../../src/contracts/state.ts';
import type { PutDeps } from '../../src/features/place-globe/put.ts';
import { put } from '../../src/features/place-globe/put.ts';

describe('the globe comes to stand', () => {
  const place = { center: { lat: 48.2, lng: 11.6 }, radiusM: 800 };
  type Asked = Parameters<DeviceStore['placeGlobe']>;
  /** A phone that has a globe already, or none. `load` is what comes after the phone has written the new place down. */
  function phone(load: () => Promise<void>, refused?: unknown) {
    const asked: Asked[] = [];
    const device = createStore<Pick<DeviceStore, 'globe' | 'placeGlobe'>>((set) => ({
      globe: null,
      async placeGlobe(...what) {
        asked.push(what);
        if (refused) throw refused;
        await Promise.resolve();
        set({ globe: { salt: 'a', ...what[0] } });
        await load();
      },
    }));
    return { asked, device: device as unknown as PutDeps['device'] };
  }
  const yes = async (): Promise<boolean> => true;

  it('as soon as the phone has written it down: nobody waits for the streets', async () => {
    const { device, asked } = phone(() => new Promise(() => undefined));
    const seen = [{ id: '12/1/1' } as AtlasPack];
    expect(await put({ device, askGrownUp: yes }, place, seen)).toBe('stands');
    expect(asked).toEqual([[place, seen]]);
    expect(device.getState().globe).toMatchObject(place);
  });

  it('also without a network', async () => {
    const { device } = phone(() => Promise.reject(new NetError('offline', 'no network')));
    expect(await put({ device, askGrownUp: yes }, place)).toBe('stands');
    await new Promise((done) => setImmediate(done));
  });

  it('never without a grown-up', async () => {
    const { device, asked } = phone(async () => undefined);
    expect(await put({ device, askGrownUp: async () => false }, place)).toBe('closed');
    expect(asked).toEqual([]);
  });

  it('and stays where it was when it has moved often enough today', async () => {
    const { device } = phone(async () => undefined, { ok: false, error: 'dailyCap' });
    expect(await put({ device, askGrownUp: yes }, place)).toBe('enough');
    expect(device.getState().globe).toBeNull();
  });

  it('or says that something else went wrong', async () => {
    const trouble = new Error('the disk is full');
    const { device } = phone(async () => undefined, trouble);
    await expect(put({ device, askGrownUp: yes }, place)).rejects.toBe(trouble);
  });
});
