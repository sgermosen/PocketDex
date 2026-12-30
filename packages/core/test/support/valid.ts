/** What must be true for every state, whatever happened before. Returns the broken promises. */
import type { GameContent, PlayerState } from '../../src/index.ts';
import { allQuests, BALANCE, COSMETIC_SLOTS, isWaiting, lightCap, maxLove, targetOf } from '../../src/index.ts';

export function brokenPromises(s: PlayerState, content: GameContent, now: number): string[] {
  const broken: string[] = [];
  const must = (ok: boolean, what: string): void => void (ok || broken.push(what));
  const known = (id: string): boolean => content.speciesById.has(id);

  // plain JSON without NaN, undefined or -0
  const visit = (v: unknown, path: string): void => {
    if (typeof v === 'number')
      must(Number.isFinite(v) && !Object.is(v, -0), `${path} is ${Object.is(v, -0) ? '-0' : v}`);
    else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) visit(x, `${path}.${k}`);
    else must(v !== undefined && typeof v !== 'function', `${path} is ${typeof v}`);
  };
  visit(s, 'state');

  // nothing that can be counted is ever below zero
  const counts = { ...s.wallet, ...s.light, ...s.bag, ...s.stats, ...s.charms, xp: s.xp, meters: s.day.meters };
  for (const [key, n] of Object.entries(counts)) must(n >= 0, `${key} is ${n}`);
  for (const n of [s.wallet.buttons, s.wallet.thread, s.light.current, s.xp, ...Object.values(s.bag)]) {
    must(Number.isInteger(n), `${n} is not a whole number`);
  }
  must(s.light.carryMeters < BALANCE.light.metersPerLight, 'uncounted metres pile up');
  must(s.light.current <= lightCap(s) + BALANCE.light.passCapBonus, 'the lantern holds too much');
  must(Number.isInteger(s.passDays) && s.passDays >= 0, 'days of the pass');
  must(s.level >= 1 && s.level <= BALANCE.xp.maxLevel, 'keeper level');
  for (const id of Object.keys(s.bag)) must(content.itemById.has(id) && s.bag[id]! > 0, `bag holds ${id}`);

  // friends
  for (const [uid, c] of Object.entries(s.creatures)) {
    must(c.uid === uid && known(c.speciesId), `creature ${uid}`);
    must(c.level >= 1 && c.level <= BALANCE.creature.maxLevel, `level of ${uid}`);
    must(c.love >= 0 && c.love <= maxLove(), `love of ${uid}`);
    must((c.fedCount ?? 0) <= BALANCE.creature.feedPerDay, `${uid} ate too much`);
    must(!!s.album[c.speciesId]?.purified, `${c.speciesId} is missing in the album`);
  }
  must(s.team.length <= BALANCE.creature.teamSize && new Set(s.team).size === s.team.length, 'team');
  for (const uid of [...s.team, ...(s.buddy ? [s.buddy] : [])]) must(!!s.creatures[uid], `helper ${uid} is not there`);

  // the map around the player
  const places = s.personal.filter((p) => p.kind !== 'stage');
  must(places.length <= BALANCE.spawn.maxPersonal, `${places.length} creatures around the player`);
  must(places.filter(isWaiting).length <= BALANCE.spawn.maxWaiting, 'too many wait');
  must(s.trails.length <= BALANCE.spawn.maxTrails, 'too many trails');
  must(new Set(s.personal.map((p) => p.id)).size === s.personal.length, 'two visitors with one id');
  for (const p of [...s.personal, ...s.trails]) {
    must(known(p.speciesId), `visitor ${p.speciesId}`);
    must((p.mistShare ?? 1) > 0 && (p.mistShare ?? 1) <= 1, `Mist of ${p.speciesId}`);
  }
  for (const p of s.personal) must(p.expiresAt > now - 1, `${p.id} should have gone`);

  const e = s.encounter;
  if (e) {
    must(!!s.outing, 'an encounter outside an outing');
    must(e.mist >= 0 && e.mist <= e.mistMax && e.round <= e.rounds, 'encounter');
    must((e.phase === 'ribbon') === (e.mist === 0), 'Mist and phase');
  }
  const o = s.outing;
  if (o) must(o.sunset || o.activeMs < o.daylightMs, 'the sun should have set');

  // boards
  must(
    s.quests.stitches >= 0 && s.quests.stitches < BALANCE.quests.stitchesPerCard,
    `${s.quests.stitches} stitches on the card`,
  );
  must(s.quests.walk.length <= 4 && s.quests.family.length <= 1, 'too many quests at once');
  const { meters, reached } = s.walkGoal;
  must(
    reached >= 0 && reached < 3 && meters >= 0 && meters < BALANCE.walkGoals[s.profile.ageBand][reached]!,
    `walking goal ${meters} m, ${reached}`,
  );
  for (const q of allQuests(s)) {
    must(content.questById.has(q.id), `quest ${q.id}`);
    must(q.progress >= 0 && q.progress <= targetOf(q.objective), `progress of ${q.id}`);
  }
  for (const r of content.realms) {
    const p = s.realms[r.id];
    must(!!p, `globe ${r.id} is missing`);
    if (!p) continue;
    must(p.stage >= 0 && p.stage <= r.stages.length && p.cleared === (p.stage === r.stages.length), `path of ${r.id}`);
    must(!p.cleared || p.unlocked, `${r.id} is free but locked`);
    r.stages.forEach((def, i) => {
      const stage = p.stages[def.id];
      must((stage?.cleared ?? false) === i < p.stage, `stage ${def.id} is out of order`);
      must(!stage || stage.stars > 0 === stage.cleared, `stars of ${def.id}`);
    });
  }
  must(!!s.realms[s.realm]?.unlocked, 'the placed globe is locked');

  must(s.pots.length >= BALANCE.garden.startPots && s.pots.length <= BALANCE.garden.maxPots, 'pots');
  for (const pot of s.pots) if (pot.seed) must(known(pot.seed.speciesId) && pot.seed.walked <= pot.seed.meters, 'pot');
  for (const slot of COSMETIC_SLOTS) {
    const worn = s.wardrobe.equipped[slot];
    must(!worn || s.wardrobe.owned.includes(worn), `wears ${worn}`);
  }
  must(s.profile.ageBand === 'adult' || !s.safety.modes.gps, 'a child with GPS');
  must(Object.values(s.safety.modes).some(Boolean), 'no way to move');
  return broken;
}
