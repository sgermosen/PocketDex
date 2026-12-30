/**
 * Apps that are too old for this server. The limit stands in the live settings, one for each store, and only a person raises it. What an app
 * says about its age is a courtesy to families, never a lock: whoever wants to can say anything, and the rules refuse what nobody may do.
 */
import { clientOf, isOlder } from '@game/core';
import { refuse } from '../http/errors.ts';
import { utcDay } from '../lib/clock.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';
import { familySeeds, seedDays } from './seeds.ts';

export class OldApps {
  private readonly base: Pick<Base, 'db' | 'clock'>;
  private readonly live: Pick<LiveStore, 'config'>;

  constructor(base: Pick<Base, 'db' | 'clock'>, live: Pick<LiveStore, 'config'>) {
    this.base = base;
    this.live = live;
  }

  /**
   * Throws 'outdated' for an app below the limit. A family goes on playing without us, for weeks perhaps, so it gets the
   * seeds of the coming days along: without them nobody waits on the map any more once the last ones are used up.
   * @param client What the app calls itself, see HEADERS.client.
   */
  async refuse(client: string | string[] | undefined, familyId?: string): Promise<void> {
    const app = clientOf(String(client ?? ''));
    const limit = app && this.live.config.apps[app.platform]?.oldest;
    if (!app || !limit || !isOlder(app.version, limit)) return;
    if (!familyId) throw refuse('outdated');
    // yesterday and tomorrow are among them, so the day of Greenwich is good enough for every family
    const days = seedDays(utcDay(this.base.clock.now()));
    throw refuse('outdated', undefined, { seeds: await familySeeds(this.base.db, familyId, days) });
  }
}
