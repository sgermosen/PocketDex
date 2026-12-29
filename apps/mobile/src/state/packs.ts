/** Only the first globe is part of the app. The figures of all others arrive as packs, quietly and before somebody looks for them. */
import type { Clock, GameContent, PlayerState, RealmId, SpeciesId } from '@game/core';
import { activeEvents, DAY, HOUR, MINUTE } from '@game/core';
import { AssetError } from '../services/assets/manifest.ts';

/** A festival comes to the phone this many days before it begins. */
const FESTIVAL_DAYS = [0, 1, 2, 3];

/** The packs that a player needs now or soon, each of them once, the most urgent ones first. */
export function packsFor(player: PlayerState, content: GameContent, clock: Clock): string[] {
  const homeOf = (id: SpeciesId): string[] => {
    const species = content.speciesById.get(id);
    return species ? [species.eventId ?? species.realm] : [];
  };
  const atLastStage = (id: RealmId): boolean => {
    const [progress, realm] = [player.realms[id], content.realmById.get(id)];
    return !!progress && !!realm && progress.stage >= realm.stages.length - 1;
  };
  return [
    ...new Set([
      player.realm,
      ...Object.values(player.creatures).flatMap(({ speciesId }) => homeOf(speciesId)),
      // it knows already who will come out of it
      ...player.pots.flatMap(({ seed }) => (seed ? homeOf(seed.speciesId) : [])),
      ...FESTIVAL_DAYS.flatMap((days) => activeEvents(content, { ...clock, now: clock.now + days * DAY })).map(
        (event) => event.id,
      ),
      ...content.realms.filter(({ id }) => player.realms[id]?.unlocked).map(({ id }) => id),
      // the globe that wakes up next should be there in that moment
      ...content.realms.filter(({ unlockAfter }) => unlockAfter && atLastStage(unlockAfter)).map(({ id }) => id),
    ]),
  ];
}

/** A pack that is there is compared with the list again after this time: it may have been repaired. */
const AGAIN_MS = 6 * HOUR;
/** Without network, or on a full phone, the next attempt comes after this time. */
const PAUSE_MS = MINUTE;

/** What our list or our files say. It stays the same, however often somebody asks. */
const FINAL: ReadonlySet<AssetError['code']> = new Set(['unknownPack', 'signature', 'manifest', 'hash']);
const isFinal = (error: unknown): boolean => error instanceof AssetError && FINAL.has(error.code);

export interface PackKeeperDeps {
  wanted(): readonly string[];
  ensure(id: string): Promise<void>;
  now(): number;
}
export interface PackKeeper {
  /** Loads what is missing. Can be called at any time: when nothing is to be done, it does nothing. */
  look(): Promise<void>;
}

/**
 * Loads one pack after the other. When one breaks off, the round is over and the next one goes on with it: a half-loaded pack is
 * thrown away as soon as another one is complete, and a phone in a tunnel would begin again and again.
 */
export function createPackKeeper({ wanted, ensure, now }: PackKeeperDeps): PackKeeper {
  const askedAt = new Map<string, number>();
  let brokeOffAt = Number.NEGATIVE_INFINITY;
  let round: Promise<void> | null = null;

  // the server may correct the clock of the phone in both directions
  const isLongAgo = (at: number, ms: number): boolean => Math.abs(now() - at) >= ms;
  const next = (): string | undefined =>
    wanted().find((id) => isLongAgo(askedAt.get(id) ?? Number.NEGATIVE_INFINITY, AGAIN_MS));

  async function go(): Promise<void> {
    // the list is read again before every pack: somebody may have made a new friend meanwhile
    for (let id = next(); id !== undefined; id = next()) {
      try {
        await ensure(id);
      } catch (error) {
        if (!isFinal(error)) {
          brokeOffAt = now();
          throw error;
        }
      }
      askedAt.set(id, now());
    }
  }

  return {
    look() {
      if (!round && !isLongAgo(brokeOffAt, PAUSE_MS)) return Promise.resolve();
      round ??= go().finally(() => {
        round = null;
      });
      return round;
    },
  };
}
