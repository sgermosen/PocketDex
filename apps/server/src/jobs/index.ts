/** All background work of the foundation. Other areas call services.jobs.add(...) in their own register function. */
import { DAY, HOUR, MINUTE } from '@game/core';
import type { Services } from '../services/index.ts';
import { prepareSeeds, removeExpired, removeOld } from './cleaning.ts';
import { sealAgain } from './keys.ts';
import { sendMails } from './mail.ts';
import { rollUpMetrics, rollUpOldDays } from './metrics.ts';
import { forgetOldHours } from './old-hours.ts';
import { lookForRobots } from './risk.ts';

export function addJobs(services: Services): void {
  const { base, jobs, outbox, settlement, consents, farewell, families, players, sealedColumns } = services;
  jobs.add(
    { name: 'mail', everyMs: MINUTE, run: () => sendMails(base, outbox) },
    { name: 'orders', everyMs: 5 * MINUTE, run: () => settlement.repair() },
    { name: 'refunds', everyMs: 12 * HOUR, run: () => settlement.findRefunds() },
    { name: 'limits', everyMs: 5 * MINUTE, run: () => families.applyDueRaises() },
    { name: 'expired', everyMs: 10 * MINUTE, run: () => removeExpired(base) },
    { name: 'old', everyMs: DAY, run: () => removeOld(base) },
    { name: 'old hours', everyMs: DAY, run: () => forgetOldHours(base, players) },
    { name: 'old orders', everyMs: DAY, run: () => settlement.forgetOld() },
    { name: 'seeds', everyMs: 3 * HOUR, run: () => prepareSeeds(base) },
    { name: 'metrics', everyMs: 10 * MINUTE, run: () => rollUpMetrics(base) },
    { name: 'old metrics', everyMs: DAY, run: () => rollUpOldDays(base) },
    { name: 'second letters', everyMs: 10 * MINUTE, run: () => consents.remind() },
    { name: 'deletions', everyMs: HOUR, run: () => farewell.deleteDue() },
    { name: 'unconfirmed', everyMs: HOUR, run: () => farewell.forgetUnconfirmed() },
    { name: 'risk', everyMs: DAY, run: () => lookForRobots(base) },
    { name: 'inactive families', everyMs: DAY, run: () => farewell.deleteInactive() },
    { name: 'data keys', everyMs: HOUR, run: () => sealAgain(base, sealedColumns) },
  );
}
