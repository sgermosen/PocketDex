import type { Species } from '@game/core';
import { useEffect, useState } from 'react';
import { services } from '../services/index.ts';
import { useModel } from '../stage/files/models.ts';
import { nameOf, useStandIn } from '../stage/index.ts';

export interface Awaited {
  /** null = there is nobody to wait for. */
  species: Pick<Species, 'id' | 'eventId' | 'realm'> | null | undefined;
  /** Its key in the scene. */
  creature: string;
  /** Nobody takes its place now, because a cue runs that is given only once. */
  busy?: boolean;
  /** Another picture is in front, for example the camera: nobody expects it on the stage. */
  away?: boolean;
}

/**
 * true = its model cannot be seen yet: its pack has not come to this phone, or the engine still reads it. The stage would put an egg there or
 * nothing at all, and nobody can tell how an egg feels: the friend has to be painted until its model is here.
 */
export function useModelMissing({ species, creature, busy, away }: Awaited): boolean {
  const id = species?.id ?? '';
  const noFile = useModel(id) === null && id !== '';
  const isLate = useStandIn(id ? [nameOf({ key: creature, speciesId: id })] : []);
  const missing = noFile || (isLate && !away);
  const [shown, setShown] = useState(missing);
  if (!busy && shown !== missing) setShown(missing);
  const pack = species?.eventId ?? species?.realm;
  useEffect(() => {
    if (noFile && pack) services.assets.ensure(pack).catch(() => undefined);
  }, [noFile, pack]);
  return busy ? shown : missing;
}
