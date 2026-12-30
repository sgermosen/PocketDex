/** Models of creatures and things. What is on the phone may change while we look at it: the pack of a later globe arrives. */
import type { Species } from '@game/core';
import { useEffect, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';

/** The files of the creature factory are all one unit high: to show something at its size, scale it by its height in metres. */
export interface FoundModel {
  source: AssetSource;
  /** Metres that it is tall in a real room. */
  height: number;
  /** How wide it is for every unit of its height: a sofa needs more room than a candle. */
  wide: number;
  /** Lengths of its clips in seconds. */
  clips: Record<string, number>;
}
const NO_CLIPS = {};

export function findModel(id: string): FoundModel | null {
  const source = services.assets.model(id);
  if (!source) return null;
  const info = services.assets.info(id);
  const [left = -0.5, right = 0.5] = [info?.bounds?.min[0], info?.bounds?.max[0]];
  const wide = 2 * Math.max(-left, right);
  return { source, height: info?.height || 1, wide, clips: info?.clips ?? NO_CLIPS };
}

/** Loads the pack of a creature long before somebody wants to see it. */
export function fetchModel({ id, realm, eventId }: Pick<Species, 'id' | 'realm' | 'eventId'>): void {
  if (!findModel(id)) services.assets.ensure(eventId ?? realm).catch(() => undefined);
}

/** null as long as it is missing. */
export function useModel(id: string): FoundModel | null {
  const [found, setFound] = useState(() => ({ id, model: findModel(id) }));
  useEffect(() => {
    const look = (): void => setFound((old) => (old.id === id && old.model ? old : { id, model: findModel(id) }));
    look();
    return services.assets.onChange(look);
  }, [id]);
  return found.id === id ? found.model : null;
}
