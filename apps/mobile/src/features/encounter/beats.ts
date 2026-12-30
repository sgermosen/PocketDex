/**
 * A meeting as a row of beats. Pure: the screen sends the commands, hands their answers in and shows what comes out. Only ids are
 * kept here, never words, so that somebody can change the language in the middle.
 */
import type { ElementId, Encounter, GameEvent, ItemId, MoodId, Species } from '@game/core';
import { facesOf, softSpotsFor, softSpotsOf } from '@game/core';

export type Beat = 'meet' | 'feel' | 'soothe' | 'game' | 'answer' | 'ribbon' | 'colours' | 'card' | 'walk';
export type Round = Extract<GameEvent, { type: 'encounter.round' }>;
export type Purified = Extract<GameEvent, { type: 'purified' }>;

export interface Scene {
  beat: Beat;
  /** Our own copy. The rules forget the encounter with the ribbon and with the last round, in the best second of the game. */
  e: Encounter;
  /** A face did not fit: now somebody says what the body does. */
  hint: boolean;
  /** Faces that were touched, right or not. They are still in their place when the question comes back after a few steps. */
  touched: readonly MoodId[];
  /** The right face was touched. */
  found: boolean;
  /** In the hand in this round. */
  charm: ElementId | null;
  treat: ItemId | null;
  /** How much the running game has thinned the Mist for the eye. */
  played: number;
  /** What the last round has done, and where it leads. */
  answer: { round: Round; to: 'soothe' | 'ribbon' | 'walk' } | null;
  /** Metres until somebody who has slipped away waits again. 0 = right here. */
  trail: number;
  friend: Purified | null;
}

export type Step =
  /** The pause is over, or somebody has touched the picture. */
  | { step: 'go' }
  /** The very first touch, answered by the rules. */
  | { step: 'guessed'; now: Encounter }
  | { step: 'touched'; face: MoodId }
  | { step: 'found' }
  /** Into the hand, or back into the bag. */
  | { step: 'treat'; id: ItemId }
  | { step: 'charm'; id: ElementId }
  /** 0-1, how much of the game is done. */
  | { step: 'play'; share: number }
  /** The answer of purify.round. now = null: it needs a little walk. */
  | { step: 'soothed'; events: readonly GameEvent[]; now: Encounter | null }
  | { step: 'sealed'; events: readonly GameEvent[] };

/** After a restart half a game begins again, but nobody has to name the feeling twice. */
export function begin(e: Encounter, mood: MoodId): Scene {
  const beat = e.phase === 'feel' ? 'meet' : e.phase;
  return {
    beat,
    // an update of the game may have given it another feeling since then
    e: { ...e, feelings: facesOf(e, mood) },
    hint: false,
    touched: [],
    found: false,
    charm: null,
    treat: null,
    played: 0,
    answer: null,
    trail: 0,
    friend: null,
  };
}

/** Where a beat leads when its time is over. A beat that waits for somebody stays as it is. */
function onward(scene: Scene): Scene {
  const { beat, found, charm, answer } = scene;
  if (beat === 'meet') return { ...scene, beat: 'feel' };
  if (beat === 'feel' && found) return { ...scene, beat: 'soothe' };
  if (beat === 'soothe' && charm) return { ...scene, beat: 'game' };
  if (beat === 'answer' && answer) return { ...scene, beat: answer.to, charm: null, treat: null, answer: null };
  if (beat === 'colours') return { ...scene, beat: 'card' };
  return scene;
}

function soothed(scene: Scene, events: readonly GameEvent[], now: Encounter | null): Scene {
  const round = events.find((event) => event.type === 'encounter.round');
  if (!round) return scene;
  const slipped = events.find((event) => event.type === 'slipped');
  const e = now ?? { ...scene.e, mist: round.mist };
  return {
    ...scene,
    beat: 'answer',
    e,
    // somebody has given the last one away while the game was running: then nobody shall see it here
    treat: round.byTreat > 0 ? scene.treat : null,
    // when a round has done less than its game has shown, the Mist stays where it is. It never comes back
    played: Math.max(0, leftOf(e) - mistShown(scene)),
    answer: { round, to: slipped ? 'walk' : now?.phase === 'ribbon' ? 'ribbon' : 'soothe' },
    trail: slipped?.trailMeters ?? 0,
  };
}

/** A step that does not belong to the beat changes nothing: a late timer, or a second thumb. */
export function next(scene: Scene, step: Step): Scene {
  const { beat, e, charm, treat } = scene;
  switch (step.step) {
    case 'go':
      return onward(scene);
    case 'guessed':
      return beat === 'feel'
        ? { ...scene, e: { ...step.now, feelings: e.feelings }, hint: step.now.feeling === 'helped' }
        : scene;
    case 'touched':
      return beat === 'feel' && !scene.touched.includes(step.face)
        ? { ...scene, touched: [...scene.touched, step.face] }
        : scene;
    case 'found':
      return beat === 'feel' ? { ...scene, found: true, hint: false } : scene;
    case 'treat':
      return beat === 'soothe' && !charm ? { ...scene, treat: treat === step.id ? null : step.id } : scene;
    case 'charm':
      return beat === 'soothe' && !charm && e.charms.includes(step.id) ? { ...scene, charm: step.id } : scene;
    case 'play':
      // some games take a little back, for example when a heart cools down. The Mist does not come back for it
      return beat === 'game' ? { ...scene, played: Math.max(scene.played, Math.min(1, step.share) * PLAYED) } : scene;
    case 'soothed':
      return beat === 'game' ? soothed(scene, step.events, step.now) : scene;
    case 'sealed': {
      const friend = step.events.find((event) => event.type === 'purified');
      return beat === 'ribbon' && friend ? { ...scene, beat: 'colours', friend } : scene;
    }
  }
}

/** Nobody can tell the feeling of a grey cloud: the Mist parts so far that there is a face in it. As much as in the first meeting of the welcome. */
export const FACE_MIST = 0.5;
/** So much stays until the ribbon is tied, otherwise there is nothing left for the big moment. */
export const LAST_MIST = 0.35;
/** The most that a running game takes away for the eye, before the rules have answered. */
const PLAYED = 0.3 * (FACE_MIST - LAST_MIST);

const leftOf = ({ mist, mistMax }: Encounter): number =>
  LAST_MIST + (FACE_MIST - LAST_MIST) * Math.min(1, Math.max(0, mist / mistMax));

/** What the eye sees of the Mist, 0-1. It only ever gets less. */
export function mistShown({ beat, e, played }: Scene): number {
  if (beat === 'meet') return 1;
  if (beat === 'card') return 0;
  return Math.max(LAST_MIST, leftOf(e) - played);
}

type Wishes = Pick<Species, 'element' | 'softSpot'>;
/** Whose sentence it is: its very own one comes with the creature, the two of its element stand in common.because. */
export type Why = 'own' | 'first' | 'second';

/** Why a soft charm helps this one. */
export const whyOf = ({ element, softSpot }: Wishes, charm: ElementId): Why =>
  softSpot?.needs === charm ? 'own' : softSpotsOf(element)[0] === charm ? 'first' : 'second';

/** The charm on the table that is a soft spot, its own one before all others. */
export function helpFor(species: Wishes, charms: readonly ElementId[]): { charm: ElementId; why: Why } | null {
  const charm = softSpotsFor(species).find((needs) => charms.includes(needs));
  return charm ? { charm, why: whyOf(species, charm) } : null;
}

/** Beats in which the encounter can still be left for later. Afterwards there is nothing that could wait. */
export const canWait = (beat: Beat): boolean => beat !== 'colours' && beat !== 'card' && beat !== 'walk';
