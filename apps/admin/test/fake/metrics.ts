/** A believable first half year: slow growth, livelier weekends, a holiday, a dip when something broke. */

import { content } from '@game/content';
import type { AdminMetrics, Rarity } from '@game/core';
import { DAY, dayKey, RARITIES, Rng } from '@game/core';

type Day = AdminMetrics['days'][number];
const HISTORY_DAYS = 200;

export interface FakeMetrics {
  history: Day[];
  of: (days: number) => AdminMetrics;
}

export function makeMetrics(now: number, seed = 7): FakeMetrics {
  const rng = new Rng(seed);
  const history = Array.from({ length: HISTORY_DAYS }, (_, i): Day => {
    const at = now - (HISTORY_DAYS - 1 - i) * DAY;
    const weekday = new Date(at).getUTCDay();
    const weekend = weekday === 6 ? 1.34 : weekday === 0 ? 1.28 : weekday === 5 ? 1.06 : 0.93;
    const growth = 260 + 1150 * (1 - Math.exp(-i / 110)) + i * 1.6;
    const outage = i === HISTORY_DAYS - 24 ? 0.55 : 1;
    // Today is not over yet.
    const part = i === HISTORY_DAYS - 1 ? 0.58 : 1;
    const activeFamilies = Math.round(growth * weekend * outage * part * rng.range(0.95, 1.05));
    const activePlayers = Math.round(activeFamilies * rng.range(2.12, 2.3));
    const kilometres = activePlayers * rng.range(1.18, 1.46) * (weekend > 1.1 ? 1.22 : 1);
    const purified = Math.round(activePlayers * rng.range(5.6, 6.9));
    const sales = Math.round(activeFamilies * rng.range(0.006, 0.0125));
    return {
      dayKey: dayKey({ now: at, tz: 0 }),
      activePlayers,
      activeFamilies,
      newFamilies: Math.round((9 + growth / 48) * weekend * outage * part * rng.range(0.7, 1.3)),
      kilometres: Math.round(kilometres * 10) / 10,
      purified,
      talks: Math.round(activePlayers * rng.range(1.3, 1.9)),
      trades: Math.round(activeFamilies * rng.range(0.03, 0.07)),
      revenueCents: Array.from({ length: sales }, () => rng.pick([199, 199, 299, 299, 499, 499, 999])).reduce(
        (n, v) => n + v,
        0,
      ),
    };
  });
  const total = (pick: (d: Day) => number): number => history.reduce((n, d) => n + pick(d), 0);
  const families = total((d) => d.newFamilies);
  const purified = total((d) => d.purified);

  const share: Record<Rarity, number> = { common: 0.585, uncommon: 0.271, rare: 0.113, epic: 0.028, legendary: 0.003 };
  const rarity = Object.fromEntries(RARITIES.map((r) => [r, Math.round(purified * share[r])])) as Record<
    Rarity,
    number
  >;
  const loved = rng
    .shuffle(content.species.filter((s) => s.rarity === 'common' || s.rarity === 'uncommon'))
    .slice(0, 10);
  const topSpecies = loved
    .map((s, i) => ({ speciesId: s.id, count: Math.round(purified * 0.052 * 0.89 ** i * rng.range(0.96, 1.04)) }))
    .sort((a, b) => b.count - a.count);

  return {
    history,
    of: (days) => ({
      days: history.slice(-Math.max(1, Math.min(days, HISTORY_DAYS))),
      totals: {
        players: Math.round(families * 2.4),
        families,
        kilometres: Math.round(total((d) => d.kilometres)),
        purified,
        revenueCents: total((d) => d.revenueCents),
      },
      playedTogetherShare: 0.683,
      topSpecies,
      rarity,
    }),
  };
}
