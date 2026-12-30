/**
 * The stage is one 3D view that stays mounted behind all screens. A screen describes what it wants to see;
 * the stage loads models, moves the camera and plays clips. The real room (stage/ar) replaces it while it is open.
 */
import type { AvatarLook, CosmeticSlot, ElementId, RealmId, SizeClass, SpeciesId, TrickId, Vec2 } from '@game/core';
import type { Unsubscribe } from './services.ts';

export type Clip = 'idle' | 'happy' | 'misted' | 'trick' | 'walk' | 'sleep' | 'talk' | 'wave';
export interface KeeperLook {
  avatar: AvatarLook;
  equipped: Partial<Record<CosmeticSlot, string>>;
}
export interface StageCreature {
  /** Creature uid, or any key that is stable while it is on stage. */
  key: string;
  speciesId: SpeciesId;
  prismatic?: boolean;
  size?: SizeClass;
  clip?: Clip;
}

export type StageScene =
  | { kind: 'empty' }
  /** Dark room, a lantern, dust in the light. lit = Wick is awake. */
  | { kind: 'title'; lit: boolean }
  /**
   * The map around the player. Position, creatures and wells come from useWorld. lookAt = key of somebody near: while the
   * keeper stands, the camera turns there.
   */
  | { kind: 'globe'; view: 'follow' | 'overview'; lookAt?: string }
  /**
   * One creature face to face in the scenery of its globe. mist 1 = completely covered. painted, here and in the
   * next two: whoever belongs here is got ready, but not shown, because the screen draws it itself as long as its model is on the way.
   */
  | {
      kind: 'encounter';
      creature: StageCreature;
      mist: number;
      realm: RealmId;
      charm?: ElementId;
      painted?: boolean;
    }
  /** The friends in the garden, with the dream pots in front. focus = uid of a friend, or `pot-<id>`: the camera goes there. */
  | { kind: 'garden'; focus?: string; painted?: boolean }
  /** One thing on a small podium. Turn it with a finger. */
  | {
      kind: 'showcase';
      subject: { creature: StageCreature } | { keeper: KeeperLook } | { model: string };
      realm?: RealmId;
      painted?: boolean;
    }
  | { kind: 'glowup'; from: StageCreature; to: SpeciesId; step: 'before' | 'glow' | 'after' }
  /** Cheer-Off: own friend in front on the left, guest at the back on the right. */
  | {
      kind: 'match';
      realm: RealmId;
      own: StageCreature[];
      ownActive: number;
      foe: StageCreature | null;
      resting: string[];
    }
  | { kind: 'campfire'; friends: StageCreature[]; keeper: KeeperLook }
  /** Friends side by side for a picture, up to three. With `keeper` the player stands behind them. */
  | { kind: 'photo'; creatures: StageCreature[]; realm: RealmId; keeper?: KeeperLook };

/** One-off effects and moves. Colours come from the creature's tint or the element. */
export type StageCue =
  | { cue: 'charm'; element: ElementId; effect: 'soft' | 'plain' | 'prickly' }
  | { cue: 'mistPuff' }
  /** The big moment: ribbon light spirals around it, the Mist bursts, colours come back. */
  | { cue: 'trueColours'; tint: [string, string] }
  | { cue: 'trick'; key: string; trick: TrickId }
  | { cue: 'clip'; key: string; clip: Clip }
  | { cue: 'hearts'; key: string }
  | { cue: 'leave'; key: string }
  | { cue: 'cheer'; side: 'own' | 'foe'; power: number; element: ElementId }
  | { cue: 'confetti' }
  | { cue: 'shake'; strength: number };

export type StageTap =
  | { on: 'creature'; key: string }
  | { on: 'well'; key: string }
  | { on: 'home' }
  /** The way to the next chapter. */
  | { on: 'gate' }
  | { on: 'pot'; id: number }
  /** What stands behind the friends in the garden: Nana's stall, the coat stand, the photo spot. */
  | { on: 'door'; to: 'shop' | 'wardrobe' | 'photo' }
  | { on: 'keeper' }
  | { on: 'ground'; pos: Vec2 };

export interface StageApi {
  cue(cue: StageCue): void;
  onTap(listener: (tap: StageTap) => void): Unsubscribe;
  /** true when everything of the current scene is loaded and visible. */
  ready(): boolean;
  /** Picture of the stage without the UI, for the album. The next one takes its place: there is never more than one. */
  snapshot(): Promise<string | null>;
  /** Throws the last picture away: when nobody wants it, when it is saved, and when the screen goes. */
  forgetPicture(): Promise<void>;
}

/** What the AR view shows. It only opens while standing still and after the safety note. */
export type ArMode =
  | { mode: 'encounter'; creature: StageCreature; mist: number; charm?: ElementId }
  | { mode: 'photo'; creatures: StageCreature[] }
  | { mode: 'tabletop' };
