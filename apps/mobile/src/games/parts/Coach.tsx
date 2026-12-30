import { useStore } from 'zustand';
import type { Gesture } from '../../ui/index.ts';
import { CoachMark } from '../../ui/index.ts';
import { gloveSize, pointAt } from '../glove.ts';
import type { Timed } from '../models/model.ts';
import type { Room, Spot } from '../room.ts';
import type { Round } from '../round.ts';

export interface CoachProps<State extends Timed, Input> {
  round: Round<State, Input>;
  room: Room;
  gesture: Gesture;
  at: Spot;
  /** For screen readers. */
  label: string;
  /** Smaller where it points at one of several things. */
  small?: boolean;
}

/** The glove shows what to do until somebody has touched something. */
export function Coach<State extends Timed, Input>({
  round,
  room,
  at,
  small = false,
  ...mark
}: CoachProps<State, Input>) {
  const touched = useStore(round.store, (now) => now.touched);
  const size = gloveSize(small, room);
  return touched ? null : <CoachMark {...mark} at={pointAt(at, size, room)} size={size} />;
}
