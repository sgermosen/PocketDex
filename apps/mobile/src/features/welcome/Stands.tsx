import { useEffect, useState } from 'react';
import type { Room } from '../../meet/index.ts';
import { Middle } from '../../meet/index.ts';
import { useStageMissing } from '../../stage/index.ts';

export interface StandsProps {
  /** Height of what `OnStage` draws in its free middle. */
  size: number;
  /** Points from the top of the screen. */
  onFoot(points: number): void;
}

/**
 * Tells the painted attic where the lantern or the keeper has its foot, because every beat leaves another place free: otherwise it would
 * float above the table. The 3D picture has a camera for that.
 */
export function Stands(props: StandsProps) {
  return useStageMissing() ? <Measured {...props} /> : null;
}

function Measured({ size, onFoot }: StandsProps) {
  const [room, setRoom] = useState<Room | null>(null);
  const foot = room && Math.round(room.middle + Math.min(size, room.height) / 2);
  useEffect(() => {
    if (foot !== null) onFoot(foot);
  }, [foot, onFoot]);
  return <Middle onRoom={setRoom} />;
}
