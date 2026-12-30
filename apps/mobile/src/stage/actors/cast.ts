/** Everybody who is on stage right now, by key. Cues find their creature here. */
import type { StageCue } from '../../contracts/stage.ts';
import type { V3 } from '../math.ts';
import type { Actor } from './Body.tsx';
import type { Pilot } from './pilot.ts';

export interface Member {
  actor(): Actor | null;
  pilot: Pilot;
  /** Where its feet are now, also on a hill and in the air. */
  feet(): V3;
}
const members = new Map<string, Member>();

export function join(key: string, member: Member): () => void {
  members.set(key, member);
  return () => {
    if (members.get(key) === member) members.delete(key);
  };
}
export const castMember = (key: string): Member | undefined => members.get(key);

/** What a screen asks of one of them, on the stage and in the real room. false = the call was for somebody else. */
export function answerCue(cue: StageCue): boolean {
  switch (cue.cue) {
    case 'trick':
      castMember(cue.key)?.actor()?.trick(cue.trick);
      return true;
    case 'clip':
      castMember(cue.key)?.actor()?.once(cue.clip);
      return true;
    case 'hearts':
      castMember(cue.key)?.actor()?.hearts();
      return true;
    default:
      return false;
  }
}
