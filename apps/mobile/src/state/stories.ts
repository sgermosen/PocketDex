/** The stories of the globes: which bubbles belong to one, whether it was told, and which one was earned. Pure, for the story screen, the campfire and the journey. */
import type { Command, GameContent, PlayerState, RealmDef, RealmId, StageDef, StoryBeat } from '@game/core';
import type { Screens } from '../contracts/nav.ts';

/** How a globe or a stage begins (intro) or what happened then (outro). A stage wins over a globe. */
export type StoryRef = Screens['story'];

/** The end of a globe. 1 = told. */
const endFlag = (realm: RealmId): string => `seen:outro:${realm}`;
/** Number, from 1, of the last stage whose story was told. */
const stageFlag = (realm: RealmId, beats: StoryRef['beats']): string =>
  beats === 'intro' ? `seen:intro:${realm}` : `seen:outro:${realm}:stages`;

/** Where a story happens. index = place of the stage on the path. */
export interface StoryPlace {
  realm: RealmDef;
  stage?: StageDef;
  index: number;
}
/** null = an older content knew it, this one does not. */
export function placeOf({ realm, stage }: StoryRef, content: GameContent): StoryPlace | null {
  if (stage === undefined) {
    const globe = content.realmById.get(realm ?? '');
    return globe ? { realm: globe, index: -1 } : null;
  }
  for (const globe of content.realms) {
    const index = globe.stages.findIndex((one) => one.id === stage);
    if (index >= 0) return { realm: globe, stage: globe.stages[index]!, index };
  }
  return null;
}

/** The bubbles. null = there is no such story: many stages have only one of the two, some have none. */
export function storyOf(ref: StoryRef, content: GameContent): readonly StoryBeat[] | null {
  const place = placeOf(ref, content);
  const beats = (place?.stage ?? place?.realm)?.[ref.beats];
  return beats?.length ? beats : null;
}

/**
 * All stories of a globe are about its guardian. Until its own stage is over it waits in the Mist, afterwards it has its
 * colours back. This is about the moment that is told, not about how far the player is now.
 */
export function guardianIsFree(ref: StoryRef, content: GameContent): boolean {
  const place = placeOf(ref, content);
  return place !== null && ref.beats === 'outro' && (!place.stage || place.stage.kind === 'guardian');
}

/** The command that remembers that this story was opened. null = nothing to remember, or a later one is remembered already. */
export function markerOf(ref: StoryRef, player: PlayerState, content: GameContent): Command | null {
  const place = placeOf(ref, content);
  if (!place || !storyOf(ref, content)) return null;
  const { realm, stage, index } = place;
  if (!stage && ref.beats === 'intro') {
    // a globe that was never reached has nothing to write into yet
    return player.realms[realm.id]?.introSeen === false ? { type: 'realm.introSeen', realm: realm.id } : null;
  }
  const [key, value] = stage ? [stageFlag(realm.id, ref.beats), index + 1] : [endFlag(realm.id), 1];
  return (player.flags[key] ?? 0) < value ? { type: 'flag', key, value } : null;
}

/**
 * A piece that was earned in the active globe and never told: its end, otherwise what happened in the newest stage. Only the
 * newest: three stages in one evening make one story, the others can be heard on the path. null = none.
 */
export function untoldStory(player: PlayerState, content: GameContent): StoryRef | null {
  const realm = content.realmById.get(player.realm);
  const progress = realm && player.realms[realm.id];
  if (!progress) return null;
  // the end is the last thing that is told: nobody wants to hear afterwards what happened just before
  if (progress.cleared) return player.flags[endFlag(realm.id)] ? null : { beats: 'outro', realm: realm.id };
  const newest = realm.stages.slice(0, progress.stage).findLast((stage) => stage.outro?.length);
  const ref: StoryRef | null = newest ? { beats: 'outro', stage: newest.id } : null;
  return ref && markerOf(ref, player, content) ? ref : null;
}
