/** Puts the globe on its place. Pure: the store and the question for the grown-up come from outside. */
import type { AtlasPack, LatLng } from '@game/core';
import type { StoreApi } from 'zustand';
import type { DeviceStore } from '../../contracts/state.ts';

export interface PutDeps {
  device: Pick<StoreApi<DeviceStore>, 'getState' | 'subscribe'>;
  askGrownUp(): Promise<boolean>;
}
export interface Place {
  center: LatLng;
  radiusM: number;
  /** Only the globe of another phone brings its own. */
  salt?: string;
}
/** closed = the grown-up has said no. enough = it has moved so often today that it stays where it is. */
export type Outcome = 'stands' | 'closed' | 'enough';

const isEnough = (error: unknown): boolean => (error as { error?: unknown } | null)?.error === 'dailyCap';

/**
 * Asks right before, because looking for the own street may take longer than the parent area stays open. The globe stands as soon as the phone
 * has written it down: nobody waits for the streets. `region` of the device tells later how they are getting on.
 */
export async function put(
  { device, askGrownUp }: PutDeps,
  place: Place,
  seen: readonly AtlasPack[] = [],
): Promise<Outcome> {
  if (!(await askGrownUp())) return 'closed';
  const before = device.getState().globe;
  let stop = (): void => undefined;
  const standing = new Promise<void>((done) => {
    stop = device.subscribe(({ globe }) => {
      if (globe !== before) done();
    });
  });
  const work = device.getState().placeGlobe(place, seen);
  // without a network it fails when the globe has been standing for a long time
  work.catch(() => undefined);
  try {
    await Promise.race([standing, work]);
    return 'stands';
  } catch (error) {
    if (isEnough(error)) return 'enough';
    throw error;
  } finally {
    stop();
  }
}
