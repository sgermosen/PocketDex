/** Wishing wells: a small surprise that is only ever found on a walk. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { Grant, ItemDef } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { MAX_SLOTS, wellAt } from '../spawn.ts';
import { MINUTE } from '../time.ts';
import { needOuting } from './guards.ts';

const W = BALANCE.well;
const idOf = (item: ItemDef): string => item.id;

export function wellOpen(g: Engine, cmd: CommandOf<'well.open'>): void {
  const { s, c } = g;
  const o = needOuting(g);
  const walkBy = cmd.at.kind === 'walkby';
  if (cmd.at.kind === 'walkby') {
    need(s.walkWell, 'notFound', 'The little well has gone');
    s.walkWell = null;
  } else {
    const { slot } = cmd.at;
    if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_SLOTS || !wellAt(slot))
      fail('notFound', 'There is no well here');
    const key = `w:${slot}`;
    if (s.claims[key]) fail('notReady', 'This well is filling up again');
    s.claims[key] = g.now + W.cooldownMin * MINUTE;
  }

  const rng = g.rng('well');
  const grants: Grant[] = [];
  const add = (id: string): void => void grants.push({ type: 'item', id, qty: 1 });
  const treats = c.items.filter((i) => i.kind === 'treat');
  for (let i = 0; i < W.treats && treats.length; i++) add(rng.choose(treats, idOf).id);
  grants.push({ type: 'buttons', amount: rng.int(...W.buttons) });
  const seeds = c.items.filter((i) => i.kind === 'seed' && W.seedWeights[i.rarity] > 0);
  if (seeds.length && rng.chance(W.seedChance)) add(rng.choose(seeds, idOf, (i) => W.seedWeights[i.rarity]).id);
  // Only keepsakes that somebody in this globe waits for: anything else would lie in the bag unused.
  const keepsakes = new Set(c.species.filter((x) => x.realm === s.realm).map((x) => x.glowUp?.item));
  const extras = c.items.filter((i) => i.kind === 'light' || i.kind === 'chime' || keepsakes.has(i.id));
  if (extras.length && rng.chance(W.extraChance)) add(rng.choose(extras, idOf).id);

  g.grant(grants, 'well');
  g.xp(BALANCE.xp.well);
  s.stats.wells++;
  o.wells++;
  g.emit({ type: 'well', walkBy, grants });
}
