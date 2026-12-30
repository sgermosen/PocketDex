/** A believable first half year: slow growth, livelier weekends, a holiday, a dip when something broke. */

import { content } from '@game/content';
import type { AdminMetrics, Rarity } from '@game/core';
import { DAY, dayKey, RARITIES, Rng } from '@game/core';

type Day = AdminMetrics['days'][number];
const HISTORY_DAYS = 200;
const CHARTER_DAYS = 28;
/** On so many days of a week a family goes out. */
const OUTINGS_A_WEEK = 2.7;

export interface FakeMetrics {
  history: Day[];
  of: (days: number) => AdminMetrics;
}

/** Families learn: they look at the screen for less time and come home to the campfire more often. */
function outingsOf(i: number, players: number, rng: Rng) {
  const learned = i / HISTORY_DAYS;
  const ended = Math.round(players * rng.range(0.9, 1.04));
  return {
    screenMinutes: Math.round(players * (32 - 5 * learned) * rng.range(0.96, 1.04)),
    ended,
    campfires: Math.round(ended * (0.55 + 0.11 * learned) * rng.range(0.96, 1.04)),
    outingsTogether: Math.round(ended * (0.71 - 0.03 * learned) * rng.range(0.96, 1.04)),
  };
}

const sum = (days: readonly Day[], of: (day: Day) => number | null): number =>
  days.reduce((total, day) => total + (of(day) ?? 0), 0);

/** Like the real server: with as many digits as the page shows. */
const round = (value: number, digits: number): number => Number(value.toFixed(digits));

function charterOf(history: readonly Day[]): AdminMetrics['charter'] {
  // the last day is not over yet
  const full = history.slice(0, -1);
  const [now, before] = [full.slice(-CHARTER_DAYS), full.slice(-2 * CHARTER_DAYS, -CHARTER_DAYS)];
  const pace = (days: readonly Day[]): number =>
    round((sum(days, (d) => d.kilometres) * 1000) / sum(days, (d) => d.screenMinutes), 1);
  const ended = sum(now, (d) => d.ended);
  return {
    together: round(sum(now, (d) => d.outingsTogether) / ended, 2),
    campfire: round(sum(now, (d) => d.campfires) / ended, 2),
    metersPerMinute: pace(now),
    metersPerMinuteBefore: pace(before),
    weekSix: { share: 0.57, families: sum(full.slice(-84, -42), (d) => d.newFamilies) },
  };
}

export function makeMetrics(now: number, seed = 7): FakeMetrics {
  const rng = new Rng(seed);
  // a second one, so that the older numbers stay what they are
  const outings = new Rng(seed + 1);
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
      ...outingsOf(i, activePlayers, outings),
      purified,
      talks: Math.round(activePlayers * rng.range(1.3, 1.9)),
      trades: Math.round(activeFamilies * rng.range(0.03, 0.07)),
      revenueCents: Array.from({ length: sales }, () => rng.pick([199, 199, 299, 299, 499, 499, 999])).reduce(
        (n, v) => n + v,
        0,
      ),
    };
  });
  const families = sum(history, (d) => d.newFamilies);
  const purified = sum(history, (d) => d.purified);
  const week = history.slice(-8, -1);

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
        kilometres: Math.round(sum(history, (d) => d.kilometres)),
        purified,
        revenueCents: sum(history, (d) => d.revenueCents),
        daysLeftOut: 0,
      },
      playedTogetherShare: 0.68,
      kilometresPerFamily: round(
        (OUTINGS_A_WEEK * sum(week, (d) => d.kilometres)) / sum(week, (d) => d.activeFamilies),
        1,
      ),
      charter: charterOf(history),
      topSpecies,
      rarity,
    }),
  };
}
