/** Nobody is lost for good: who wanders off, or is left alone, can be found again with the cleared Mist still gone. */

import { BALANCE } from '../balance.ts';
import type { Engine } from '../engine.ts';
import { rarityRank } from '../ids.ts';
import { legendOf } from '../spawn.ts';
import type { Encounter, Trail } from '../state.ts';
import { DAY } from '../time.ts';

const S = BALANCE.spawn;

type Found = Pick<Encounter, 'speciesId' | 'prismatic' | 'size' | 'ring' | 'bound'> & { mistShare: number };

function addTrail(g: Engine, who: Found, meters: number, number = g.s.nextUid++): void {
  const { s } = g;
  s.trails.push({
    id: `t${number.toString(36)}`,
    speciesId: who.speciesId,
    prismatic: who.prismatic,
    size: who.size,
    ring: who.ring,
    metersLeft: meters,
    mistShare: who.mistShare,
    expiresAt: g.now + S.waitDays * DAY,
    ...(who.bound ? { bound: true } : {}),
  });
  if (s.trails.length <= S.maxTrails) return;
  const rank = (t: Trail): number => rarityRank(g.species(t.speciesId).rarity);
  const least = s.trails.reduce((a, b) => (rank(b) < rank(a) ? b : a));
  s.trails = s.trails.filter((t) => t.id !== least.id);
}

/** Those at the end of their trail step out as soon as there is room next to the player. */
export function showWaitingTrails(g: Engine): void {
  for (const t of [...g.s.trails]) {
    if (t.metersLeft > 0) continue;
    const { speciesId, ring, prismatic, size, mistShare, bound } = t;
    const number = g.numberOf(t.id);
    const here = { speciesId, ring, prismatic, size, mistShare, number, bound };
    if (!g.personal({ ...here, kind: 'trail', stay: 'waiting' })) return;
    g.s.trails = g.s.trails.filter((x) => x.id !== t.id);
  }
}

/**
 * Puts the creature of an encounter back into the world. A gift of a stage stays right here for as long as it takes;
 * everybody else is `meters` away.
 */
export function putBack(g: Engine, e: Encounter, meters: number, leastMist = 0): void {
  const who = { ...e, mistShare: Math.max(leastMist, e.mist / e.mistMax) };
  const number = g.numberOf(e.id);
  if (e.kind === 'stage') {
    const { speciesId, ring, prismatic, size, mistShare, stageId, bound } = who;
    g.personal({
      speciesId,
      kind: 'stage',
      ring,
      stay: 'waiting',
      prismatic,
      size,
      mistShare,
      number,
      bound,
      ...(stageId ? { stageId } : {}),
    });
    return;
  }
  addTrail(g, who, meters, number);
  if (meters <= 0) showWaitingTrails(g);
}

/**
 * A finished family quest shows the way to a legend once the guardian of its globe is free: first to one that is still
 * missing in the album, if possible the one of this globe.
 * @param bound The quest was begun on a phone that nobody has checked.
 */
export function legendTrail(g: Engine, bound?: true): void {
  const { s, c } = g;
  const free = c.realms.filter((r) => s.realms[r.id]?.cleared).flatMap((r) => legendOf(c, r.id) ?? []);
  const onTheWay = new Set([...s.trails, ...s.personal].map((x) => x.speciesId));
  const away = free.filter((x) => !onTheWay.has(x.id));
  const missing = away.filter((x) => !s.album[x.id]?.purified);
  const wanted = missing.length ? missing : away;
  const legend = wanted.find((x) => x.realm === s.realm) ?? wanted[0];
  if (!legend) return;
  const who = { speciesId: legend.id, prismatic: false, size: 'normal', ring: 2, mistShare: 1, bound } as const;
  addTrail(g, who, S.legendTrailM);
  g.events.push({ type: 'trail.found', speciesId: legend.id, trailMeters: S.legendTrailM });
}
