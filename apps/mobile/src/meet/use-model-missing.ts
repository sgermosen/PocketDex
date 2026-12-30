import type { Species } from '@game/core';
import { useEffect, useState } from 'react';
import { services } from '../services/index.ts';
import { useModel } from '../stage/files/models.ts';

/**
 * true = the pack with its model has not come to this phone yet. The stage would put an egg there, and nobody can tell how an egg feels:
 * the friend has to be painted until its model is here. busy = nobody takes its place now, because a cue runs that is given only once.
 */
export function useModelMissing(
  { id, eventId, realm }: Pick<Species, 'id' | 'eventId' | 'realm'>,
  busy: boolean,
): boolean {
  const missing = useModel(id) === null;
  const [shown, setShown] = useState(missing);
  if (!busy && shown !== missing) setShown(missing);
  const pack = eventId ?? realm;
  useEffect(() => {
    if (missing) services.assets.ensure(pack).catch(() => undefined);
  }, [missing, pack]);
  return busy ? shown : missing;
}
