/** Things that only the server does: gifts, trades, seeds of the day. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import { addCreature, levelLimit, markAlbum } from '../creature.ts';
import type { Engine } from '../engine.ts';
import { fail } from '../errors.ts';
import type { SizeClass } from '../state.ts';
import { daysBetween, isDayKey } from '../time.ts';
import { checkGrants, finite, owned } from './guards.ts';

const SIZES: readonly SizeClass[] = ['tiny', 'normal', 'big'];

export function sysGrant(g: Engine, cmd: CommandOf<'sys.grant'>): void {
  checkGrants(g, cmd.grants);
  const reason = String(cmd.reason);
  if (reason.startsWith('gift')) g.s.stats.gifts++;
  g.grant(cmd.grants, reason, reason.startsWith('store:'));
}

const byDay = ([a]: [string, number], [b]: [string, number]): number => (a < b ? -1 : 1);

/**
 * Seeds of the day, for some days ahead. Those that the player had from the own last day on stay next to them: a phone
 * without network goes on playing with them and may tell us only weeks later whom it met.
 */
export function sysSeeds(g: Engine, cmd: CommandOf<'sys.seeds'>): void {
  const { s } = g;
  const seeds = Object.entries(cmd.seeds ?? {});
  if (!seeds.length || !seeds.every(([day, seed]) => isDayKey(day) && Number.isInteger(seed))) {
    fail('invalid', 'Not a list of seeds');
  }
  const last = s.day.dayKey;
  // a flight west brings the day before back, and the first half hour of a day begins in the one before that
  const held = Object.entries(s.seeds)
    .filter(([day]) => !last || daysBetween(last, day) >= -2)
    .sort(byDay)
    .slice(0, BALANCE.limits.seedDays + 1);
  s.seeds = Object.fromEntries([...held, ...seeds].sort(byDay));
  // minus zero is a whole number too, and another one after a save
  for (const [day] of seeds) s.seeds[day] ||= 0;
}

/** Both families have agreed. The new friend starts a new friendship: one heart at most, and no name. */
export function sysTrade(g: Engine, cmd: CommandOf<'sys.trade'>): void {
  const { s } = g;
  const mine = owned(g, cmd.giveUid);
  if (mine.bound) fail('forbidden', 'This one cannot be traded');
  const gave = mine.speciesId;
  const { receive } = cmd;
  const species = g.species(receive.speciesId);
  delete s.creatures[mine.uid];
  s.team = s.team.filter((u) => u !== mine.uid);
  if (s.buddy === mine.uid) s.buddy = null;
  const creature = addCreature(s, {
    speciesId: species.id,
    origin: 'trade',
    realm: g.c.realmById.has(receive.metRealm) ? receive.metRealm : s.realm,
    now: g.now,
    level: Math.min(levelLimit(s.level), Math.max(1, Math.floor(finite(receive.level, 'level')))),
    prismatic: receive.prismatic === true,
    size: SIZES.includes(receive.size) ? receive.size : 'normal',
    love: Math.min(BALANCE.creature.hearts[0], Math.max(0, Math.floor(finite(receive.love, 'love')))),
  });
  const isNew = markAlbum(s, creature.speciesId, g.now, creature.prismatic);
  s.stats.trades++;
  g.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason: 'trade' });
  g.emit({ type: 'trade.done', gave, got: creature.speciesId });
}
