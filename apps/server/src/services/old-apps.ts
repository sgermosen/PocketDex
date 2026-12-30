/**
 * Apps that are too old for this server. The limit stands in the live settings, one for each store, and only a person raises it. What an app
 * says about its age is a courtesy to families, never a lock: whoever wants to can say anything, and the rules refuse what nobody may do.
 */
import type { SafetySettings } from '@game/core';
import { clientOf, isOlder } from '@game/core';
import { refuse } from '../http/errors.ts';
import { utcDay } from '../lib/clock.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';
import { familySeeds, seedDays } from './seeds.ts';
import type { PlayerSession } from './sessions.ts';

export class OldApps {
  private readonly base: Pick<Base, 'db' | 'clock'>;
  private readonly live: Pick<LiveStore, 'config'>;

  constructor(base: Pick<Base, 'db' | 'clock'>, live: Pick<LiveStore, 'config'>) {
    this.base = base;
    this.live = live;
  }

  /**
   * Throws 'outdated' for an app below the limit. The family goes on playing without us, for weeks perhaps, so the answer
   * brings what a phone needs for that: see ApiError.alone.
   * @param client What the app calls itself, see HEADERS.client.
   */
  async refuse(
    client: string | string[] | undefined,
    who?: Pick<PlayerSession, 'familyId' | 'playerId'>,
  ): Promise<void> {
    const app = clientOf(String(client ?? ''));
    const limit = app && this.live.config.apps[app.platform]?.oldest;
    if (!app || !limit || !isOlder(app.version, limit)) return;
    if (!who) throw refuse('outdated');
    const { db, clock } = this.base;
    // yesterday and tomorrow are among them, so the day of Greenwich is good enough for every family
    const seeds = await familySeeds(db, who.familyId, seedDays(utcDay(clock.now())));
    const [player] = await db.query<{ safety: SafetySettings }>(
      "SELECT state -> 'safety' AS safety FROM players WHERE id = $1",
      [who.playerId],
    );
    throw refuse('outdated', undefined, { alone: { seeds, ...player } });
  }
}
