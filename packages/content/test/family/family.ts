/** A whole family over many days: which days, what weather, who comes along, what grown-ups order. */
import type { GameContent, OfferDef, PlayerState } from '@game/core';
import { BALANCE, DAY, dayKey, HOUR, MINUTE, Rng, statsOf, strengthOf } from '@game/core';
import type { Habit } from './habits.ts';
import { atHome, collect, unpack } from './model-home.ts';
import { goOut, greetWaiting } from './model-outing.ts';
import type { Diary } from './model-player.ts';
import { ModelPlayer } from './model-player.ts';

const ZONES = [-480, -300, -180, 0, 60, 330, 540];
/** A Monday. Families start on any day of the following year, so every festival is part of the average. */
const FIRST_DAY = Date.UTC(2026, 9, 5);

export interface FamilyResult {
  habit: string;
  /** Families with the same number have the same luck, whatever their habits are. */
  number: number;
  diary: Diary;
  state: PlayerState;
  /** Strength of the three best friends. */
  strength: number;
}

const monthlyOrder = (content: GameContent, orders: Habit['orders'], cap: number): OfferDef[] => {
  const cents = (o: OfferDef): number => (o.price.currency === 'real' ? o.price.cents : 0);
  const sells = (fits: (g: OfferDef['grants'][number]) => boolean): OfferDef | undefined =>
    content.offers.find((o) => o.price.currency === 'real' && o.grants.some(fits));
  const pass = sells((g) => g.type === 'pass');
  const rides = sells((g) => g.type === 'item' && content.itemById.get(g.id)?.effect.type === 'ride');
  if (!orders || !rides || !pass) return [];
  const first = orders === 'pass-and-rides' ? [pass] : [];
  const left = cap - first.reduce((n, o) => n + cents(o), 0);
  return [...first, ...Array.from({ length: Math.floor(left / cents(rides)) }, () => rides)];
};

export function strengthOfTeam(content: GameContent, state: PlayerState): number {
  return Object.values(state.creatures)
    .map((c) => strengthOf(content.speciesById.get(c.speciesId)!, c))
    .sort((a, b) => b - a)
    .slice(0, BALANCE.creature.teamSize)
    .reduce((n, x) => n + x, 0);
}

export function playFamily(content: GameContent, habit: Habit, number: number, days: number, until?: (p: ModelPlayer) => boolean): FamilyResult[] {
  const luck = new Rng(number * 7919 + 1);
  const tz = luck.pick(ZONES);
  const firstDay = FIRST_DAY + ((number * 37) % 364) * DAY;
  const guest = habit.children === 1;
  const children = Array.from(
    { length: habit.children },
    (_, i) => new ModelPlayer(content, habit, `family-${number}-${i}`, firstDay + 9 * HOUR - tz * MINUTE, tz, guest),
  );
  let orders: OfferDef[] = [];

  for (let day = 0; day < days; day++) {
    const midnight = firstDay + day * DAY - tz * MINUTE;
    const weekday = Math.round((firstDay + day * DAY - FIRST_DAY) / DAY) % 7;
    const rain = !!habit.rainEvery && Math.floor(day / 7) % habit.rainEvery === habit.rainEvery - 1;
    const weather = new Rng(number * 1009 + day);
    const leave = midnight + (weekday > 4 ? weather.range(9.5, 17.5) : weather.range(15, 18)) * HOUR;
    if (day % 30 === 0) orders = monthlyOrder(content, habit.orders, BALANCE.limits.monthlyCapCents);
    if (habit.weekdays.includes(weekday)) {
      const order = orders.shift();
      const meters = rain && !habit.gentle ? BALANCE.limits.strollMetersPerDay : habit.meters * weather.range(0.8, 1.2);
      for (const p of children) {
        p.now = leave;
        p.day = day + 1;
        if (!guest) p.run({ type: 'sys.seeds', seeds: familySeeds(number, p) });
        if (order) p.run({ type: 'sys.purchase', offer: order.id, orderId: `${number}-${day}-${order.id}` });
        collect(p);
        goOut(p, { meters, sofa: rain, route: new Rng(number * 31 + day) }, unpack);
        p.now += 5 * MINUTE;
        p.run({ type: 'outing.end' });
        if (rain) p.diary.outings.at(-1)!.onSofa = true;
        atHome(p);
        greetWaiting(p);
        nextGlobe(p);
      }
      shareFamilyQuest(children);
    }
    for (const p of children) p.diary.pages[day + 1] = Object.values(p.state.album).filter((x) => x.purified).length;
    if (until && children.every(until)) break;
  }
  return children.map((p) => ({ habit: habit.id, number, diary: p.diary, state: p.state, strength: strengthOfTeam(content, p.state) }));
}

/** The server gives brothers and sisters the same seeds, so they see the same creatures. */
function familySeeds(number: number, p: ModelPlayer): Record<string, number> {
  const days = [-1, 0, 1].map((n) => dayKey({ now: p.now + n * DAY, tz: p.tz }));
  return Object.fromEntries(days.map((d) => [d, Math.floor(new Rng(number ^ Date.parse(d)).next() * 2 ** 32)]));
}

function shareFamilyQuest(children: readonly ModelPlayer[]): void {
  if (children.length < 2) return;
  const done = children.map((p) => p.state.quests.weekly.reduce((n, q) => n + q.progress, 0));
  children.forEach((p, i) => {
    const others = done.reduce((n, x, k) => n + (k === i ? 0 : x), 0);
    p.run({ type: 'sys.family', weekKey: p.state.quests.weekKey, others });
    collect(p);
  });
}

function nextGlobe(p: ModelPlayer): void {
  const { realm, realms } = p.state;
  if (!realms[realm]!.cleared) return;
  const next = p.content.realms.find((r) => realms[r.id]!.unlocked && !realms[r.id]!.cleared);
  if (next) p.run({ type: 'realm.select', realm: next.id });
}

/** Courage, glow and zip of one friend at one level: the numbers that money must never touch. */
export const numbersOf = (content: GameContent, speciesId: string, level: number) =>
  statsOf(content.speciesById.get(speciesId)!, level);
