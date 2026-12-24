/** Everybody who is on stage right now, by key. Cues find their creature here. */
import type { Actor } from './Creature.tsx';
import type { Pilot } from './pilot.ts';

export interface Member {
  actor(): Actor | null;
  pilot: Pilot;
}
const members = new Map<string, Member>();

export function join(key: string, member: Member): () => void {
  members.set(key, member);
  return () => {
    if (members.get(key) === member) members.delete(key);
  };
}
export const castMember = (key: string): Member | undefined => members.get(key);
