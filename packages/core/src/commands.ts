/**
 * The only way to change a PlayerState is to execute a Command.
 * The same reducer runs on the device (instantly, offline) and on the server (authoritative).
 * Commands never contain coordinates.
 */

import type { GameContent, Grant } from './content-types.ts';
import type {
  CosmeticId,
  CosmeticSlot,
  ElementId,
  ItemId,
  MoodId,
  OfferId,
  QuestId,
  Rarity,
  RealmId,
  Ring,
  SealId,
  SpeciesId,
  StageId,
  WalkMode,
} from './ids.ts';
import type { MatchAction } from './match-types.ts';
import type { Creature, Encounter, Outing, PlayerState, Profile, SafetySettings, SpawnKind } from './state.ts';

export type Command =
  // --- time and movement
  /** Sent at start-up, every half minute and at midnight: rolls days, weeks, quests, events, expiries, daylight. */
  | { type: 'tick'; activeMs: number }
  /** Begin a trip. together = the two-person handshake was done. */
  | { type: 'outing.start'; together: boolean }
  /** Campfire reached: recap and small thank-you gift. Always possible, never penalised. */
  | { type: 'outing.end' }
  /** Grown-up adds 15 minutes, once per outing. */
  | { type: 'outing.extend' }
  /** Accepted walking distance. Ring is where the player is now. */
  | { type: 'walk'; meters: number; ms: number; mode: WalkMode; ring: Ring }
  /** The grown-up placed the globe somewhere. flavour = 0-63, see flavourOf() in @game/globe. */
  | { type: 'globe.place'; flavour: number }
  // --- purify
  /**
   * Meet a creature. The client never says which creature it is: the engine derives species, size and
   * colours from the seed of the day, so a modified app cannot invent a legendary one.
   */
  | {
      type: 'purify.start';
      from:
        | {
            kind: 'wild';
            /** Opaque number of the map cell. Only this family's devices can turn it into a place. */
            slot: number;
            /** Half-hour window, see spawnWindow(). */
            window: number;
            ring: Ring;
          }
        /** Personal creatures (walk-by, trail, called, stage) are already in the state. */
        | { kind: 'personal'; id: string };
      mode: WalkMode;
    }
  /** "How does it feel?" One guess; a wrong one gets a hint and no penalty. */
  | { type: 'purify.feeling'; guess: MoodId }
  /** One soothing round: a charm, an optional treat and the mini game score 0-1. */
  | { type: 'purify.round'; charm: ElementId; treat?: ItemId; score: number }
  /** Ribbon seal drawn; quality 0-1; duet when two people drew it together. */
  | { type: 'purify.seal'; quality: number; duet?: boolean }
  | { type: 'purify.leave' }
  // --- places
  /** Map well by its opaque slot number, or the personal well that appears while walking. */
  | { type: 'well.open'; at: { kind: 'map'; slot: number } | { kind: 'walkby' } }
  // --- creatures
  | { type: 'creature.buddy'; uid: string | null }
  | { type: 'creature.team'; uids: string[] }
  | { type: 'creature.feed'; uid: string; item: ItemId }
  | { type: 'creature.level'; uid: string }
  | { type: 'creature.glowup'; uid: string; together?: boolean }
  | { type: 'creature.release'; uids: string[] }
  | { type: 'creature.rename'; uid: string; nickname: string }
  | { type: 'creature.favourite'; uid: string; on: boolean }
  // --- garden
  /** Plant a mystery seed from the bag (item) or a named seed from the seed box (seedId). */
  | { type: 'pot.plant'; pot: number; item?: ItemId; seedId?: string }
  | { type: 'pot.open'; pot: number }
  // --- items
  /** guest: who comes with a Cloud Ride, one of rideGuests(). Left out = the first of them. */
  | { type: 'item.use'; item: ItemId; guest?: SpeciesId }
  // --- quests, gifts, stages, realms
  | { type: 'quest.claim'; id: QuestId }
  /** Another quest of the same kind, please. Only from the board for the next walk. */
  | { type: 'quest.swap'; id: QuestId }
  | { type: 'stage.bonus'; stage: StageId }
  | { type: 'realm.select'; realm: RealmId }
  | { type: 'realm.introSeen'; realm: RealmId }
  /** Whole fight as an action log; the reducer replays it to know who won. */
  | {
      type: 'match.finish';
      stage: StageId;
      seed: number;
      actions: MatchAction[];
      /**
       * Hearts of the team when it began, in the order of the team. Somebody may win a heart by walking in the
       * meantime. Left out = as they are now.
       */
      hearts?: number[];
    }
  // --- together
  | { type: 'talk'; speciesId: SpeciesId }
  // --- shop and wardrobe
  | { type: 'shop.buy'; offer: OfferId }
  | { type: 'wardrobe.equip'; slot: CosmeticSlot; id: CosmeticId | null }
  // --- profile
  | { type: 'profile.update'; patch: Partial<Pick<Profile, 'nickname' | 'avatar' | 'locale' | 'helper' | 'ageBand'>> }
  | { type: 'starter.choose'; speciesId: SpeciesId }
  | { type: 'flag'; key: string; value: number }
  /** Only from the parent area. */
  | { type: 'safety.update'; patch: Partial<SafetySettings> }
  // --- system: refused when it comes from a client
  /** Won a family Cheer-Off that the server ran. */
  | { type: 'sys.match'; stage: StageId }
  /** Which quest the family is working on and what the other members have done for it. Made by familyNews(). */
  | { type: 'sys.family'; number: number; week: string; others: number }
  /** Seeds of the day (local day key -> seed), issued per family by the server. */
  | { type: 'sys.seeds'; seeds: Record<string, number> }
  | { type: 'sys.grant'; grants: Grant[]; reason: string }
  | { type: 'sys.trade'; giveUid: string; receive: Creature }
  /** Real-money offer that was paid (or sandbox-paid). */
  | { type: 'sys.purchase'; offer: OfferId; orderId: string }
  /** Refund: takes back what is still there, never below zero. */
  | { type: 'sys.revoke'; grants: Grant[]; reason: string };

export type CommandType = Command['type'];
export type CommandOf<T extends CommandType> = Extract<Command, { type: T }>;
export const isSystemCommand = (c: { type: string }): boolean => c.type.startsWith('sys.');

export type GameErrorCode =
  /** Not a command of this version, or a mistake of ours. The state did not change. */
  | 'unknown'
  | 'notFound'
  | 'notEnoughLight'
  | 'notEnoughMoney'
  | 'notEnoughItems'
  | 'dailyCap'
  | 'lifetimeCap'
  | 'alreadyClaimed'
  | 'notReady'
  | 'locked'
  | 'busy'
  | 'noEncounter'
  | 'invalid'
  | 'quietHours'
  /** The moon covers the sun somewhere on Earth: nobody shall hold up a phone and look past it. */
  | 'eclipse'
  /** Daily minutes used up or the globe's daylight is over. */
  | 'sleepy'
  | 'noOuting'
  | 'strollCap'
  | 'parentOnly'
  | 'forbidden';

/** Facts about what just happened. Drive quests, toasts, sounds, animations and server projections. */
export type GameEvent =
  | { type: 'day.new'; dayKey: string }
  | { type: 'outing.started'; daylightMs: number; together: boolean }
  /** Fired once when daylight is nearly over (5 minutes left). */
  | { type: 'outing.dusk'; msLeft: number }
  | { type: 'outing.sunset' }
  /** forgotten: nobody went to the campfire, it ended by itself hours later. */
  | { type: 'outing.ended'; outing: Outing; grants: Grant[]; forgotten?: true }
  | { type: 'walked'; meters: number; mode: WalkMode; ring: Ring }
  | { type: 'walk.goal'; index: number; meters: number }
  | { type: 'light'; amount: number; reason: 'walk' | 'item' | 'spend' | 'grant' | 'handshake' }
  | { type: 'xp'; amount: number }
  | { type: 'level.up'; level: number; grants: Grant[] }
  | { type: 'wallet'; currency: 'buttons' | 'thread'; amount: number; reason: string }
  | { type: 'item'; id: ItemId; qty: number }
  | { type: 'cosmetic'; id: CosmeticId }
  | { type: 'personal.spawn'; id: string; speciesId: SpeciesId; kind: SpawnKind }
  | { type: 'walkwell.spawn'; id: string }
  | { type: 'encounter.start'; encounter: Encounter }
  | {
      type: 'encounter.round';
      charm: ElementId;
      effect: 'soft' | 'plain' | 'prickly';
      /** Mist removed by each source this round. */
      byCharm: number;
      byGame: number;
      byTreat: number;
      favouriteTreat: boolean;
      mist: number;
    }
  | { type: 'encounter.feeling'; right: boolean; mood: MoodId; mist: number }
  | { type: 'encounter.ready' }
  | {
      type: 'purified';
      creature: Creature;
      speciesId: SpeciesId;
      element: ElementId;
      rarity: Rarity;
      ring: Ring;
      isNew: boolean;
      seal: SealId;
      /** Only for the celebration. Rewards never depend on it. */
      grade: 'nice' | 'great' | 'perfect';
      softHits: number;
      duet: boolean;
      kind: SpawnKind;
    }
  | { type: 'slipped'; speciesId: SpeciesId; trailMeters: number }
  /** The family quest showed the way to a legend. */
  | { type: 'trail.found'; speciesId: SpeciesId; trailMeters: number }
  | { type: 'well'; walkBy: boolean; grants: Grant[] }
  | { type: 'fed'; uid: string; item: ItemId; favourite: boolean }
  | { type: 'love'; uid: string; amount: number; hearts: number; heartUp: boolean }
  | { type: 'creature.level'; uid: string; level: number }
  | { type: 'glowup'; uid: string; from: SpeciesId; to: SpeciesId; isNew: boolean }
  | { type: 'released'; count: number; thread: number }
  | { type: 'creature.joined'; creature: Creature; isNew: boolean; reason: string }
  | { type: 'charm.mastery'; element: ElementId; level: number }
  | { type: 'pot.planted'; pot: number }
  | { type: 'pot.ready'; pot: number }
  | { type: 'hatched'; creature: Creature; isNew: boolean }
  | { type: 'quest.progress'; id: QuestId; progress: number; target: number }
  | { type: 'quest.done'; id: QuestId }
  /** bonus: this quest filled the button card. */
  | { type: 'quest.claimed'; id: QuestId; grants: Grant[]; bonus?: Grant[] }
  | { type: 'stage.progress'; stage: StageId }
  | { type: 'stage.star'; stage: StageId; stars: number }
  | { type: 'stage.cleared'; stage: StageId; realm: RealmId; grants: Grant[] }
  | { type: 'realm.cleared'; realm: RealmId; next?: RealmId }
  | { type: 'realm.selected'; realm: RealmId }
  | { type: 'match.result'; stage: StageId; won: boolean }
  | { type: 'together'; what: 'handshake' | 'talk' | 'duet' | 'match' | 'glowup' }
  | { type: 'bought'; offer: OfferId; grants: Grant[] }
  | { type: 'boost'; stat: string; until: number }
  | { type: 'chime'; until: number }
  | { type: 'sleepy'; reason: 'eclipse' | 'minutes' | 'quiet' }
  | { type: 'trade.done'; gave: SpeciesId; got: SpeciesId };

export type GameEventType = GameEvent['type'];

export interface Ctx {
  /** Epoch milliseconds. */
  now: number;
  /** Minutes to add to UTC to get the player's local time, for example -240. */
  tz: number;
  content: GameContent;
  /** What a clock showed that was ahead. It says who stood there and nothing else: see Engine.seen. */
  shownAt?: number;
  /** The command comes from a verified grown-up (parent gate on the device, adult session on the server). */
  parent?: boolean;
  /** This grown-up has a family account with a confirmed address. Only then the live map can be switched on. */
  confirmed?: boolean;
  /** Skips stroll caps, quiet hours and minutes. Only for automated tests. */
  sandbox?: boolean;
}

export type Result =
  { ok: true; state: PlayerState; events: GameEvent[] } | { ok: false; error: GameErrorCode; message: string };
