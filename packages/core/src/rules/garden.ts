/** Dream pots: plant, walk, say hello. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import { addCreature, levelLimit, markAlbum } from '../creature.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import type { Pot } from '../state.ts';

export function potPlant(g: Engine, cmd: CommandOf<'pot.plant'>): void {
  const { s } = g;
  const pot = s.pots.find((p) => p.id === cmd.pot);
  need(pot, 'notFound', 'No such pot');
  if (pot.seed) fail('busy', 'Something is already growing here');
  pot.seed = cmd.seedId ? namedSeed(g, cmd.seedId) : mysterySeed(g, cmd.item ?? '');
  g.emit({ type: 'pot.planted', pot: pot.id });
}

function namedSeed(g: Engine, id: string): NonNullable<Pot['seed']> {
  const { s } = g;
  const seed = s.seedBox.find((x) => x.id === id);
  need(seed, 'notFound', 'No such seed');
  s.seedBox = s.seedBox.filter((x) => x.id !== id);
  const { speciesId, meters, bound } = seed;
  return { speciesId, pool: [speciesId], meters, walked: 0, plantedAt: g.now, ...(bound ? { bound } : {}) };
}

/** Only ever found on a walk, never sold. Everybody who may be inside is listed before it is planted. */
function mysterySeed(g: Engine, itemId: string): NonNullable<Pot['seed']> {
  const { id, effect } = g.item(itemId);
  if (effect.type !== 'seed') return fail('invalid', 'This is not a seed');
  const pool = g.c.seedPools.find((p) => p.id === effect.pool)?.species ?? [];
  if (!pool.length) fail('notFound', 'Empty seed');
  g.take(id);
  const speciesId = g.rng('seed').choose(pool, String);
  return { speciesId, pool: [...pool], meters: effect.meters, walked: 0, plantedAt: g.now };
}

export function potOpen(g: Engine, cmd: CommandOf<'pot.open'>): void {
  const { s } = g;
  const pot = s.pots.find((p) => p.id === cmd.pot);
  need(pot, 'notFound', 'No such pot');
  const seed = pot.seed;
  need(seed, 'notReady', 'Nothing is growing here');
  if (seed.walked < seed.meters) fail('notReady', 'It still wants to walk a little');
  const { hatched, joinPerKeeperLevels } = BALANCE.creature;
  const prismatic = g.rng('hatch').chance(BALANCE.spawn.prismaticChance * hatched.prismaticFactor);
  const creature = addCreature(s, {
    speciesId: g.species(seed.speciesId).id,
    origin: 'seed',
    realm: s.realm,
    now: g.now,
    level: Math.min(levelLimit(s.level), hatched.level + Math.floor(s.level / joinPerKeeperLevels)),
    prismatic,
    love: hatched.love,
    ...(seed.bound ? { bound: true } : {}),
  });
  pot.seed = null;
  const isNew = markAlbum(s, creature.speciesId, g.now, prismatic);
  s.stats.hatched++;
  g.xp(BALANCE.xp.hatch + (isNew ? BALANCE.xp.newPage : 0));
  g.emit({ type: 'hatched', creature: { ...creature }, isNew });
}
