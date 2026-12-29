import { useStore } from 'zustand';
import type { Gesture } from '../../ui/index.ts';
import { CoachMark } from '../../ui/index.ts';
import type { Timed } from '../models/model.ts';
import type { Spot } from '../room.ts';
import type { Round } from '../round.ts';

export interface CoachProps<State extends Timed, Input> {
  round: Round<State, Input>;
  gesture: Gesture;
  at: Spot;
  /** For screen readers. */
  label: string;
  size?: number;
}

/** The glove shows what to do until somebody has touched something. */
export function Coach<State extends Timed, Input>({ round, ...mark }: CoachProps<State, Input>) {
  const touched = useStore(round.store, (now) => now.touched);
  return touched ? null : <CoachMark {...mark} />;
}
