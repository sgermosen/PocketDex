/** Is there a way to every page of the album that costs no money? Looks at the data only, nobody has to walk for it. */
import type { GameContent, Grant, SpeciesId } from '@game/core';
import { chancesNow, DAY, RINGS, spawnWindow, windowStart } from '@game/core';

/** One whole year with every festival in it. */
const YEAR = Array.from({ length: 366 }, (_, i) => Date.UTC(2026, 9, 5, 12) + i * DAY);
const HOURS = [0, 6, 12, 18];

/** Everybody who can stand on the map one day, with the guardian of each globe already free. */
function onTheMap(content: GameContent): Set<SpeciesId> {
  const met = new Set<SpeciesId>();
  const look = (realm: string, now: number): void => {
    const free = { unlocked: true, stage: 12, cleared: true, introSeen: true, stages: {} };
    const view = { seeds: {}, realm, realms: { [realm]: free }, flavour: 0 };
    const clock = { now: windowStart(spawnWindow(now)), tz: 0 };
    for (const ring of RINGS)
      for (const { species, share } of chancesNow(content, view, clock, ring)) if (share > 0) met.add(species.id);
  };
  for (const realm of content.realms) for (const hour of HOURS) look(realm.id, YEAR[0]! + hour * 3_600_000);
  for (const day of YEAR) look(content.realms[0]!.id, day);
  return met;
}

/** Presents that need no money: stages, quests, festivals and the shelves with button prices. */
function presents(content: GameContent): Grant[] {
  return [
    ...content.realms.flatMap((r) => r.stages.flatMap((s) => [...s.rewards, ...(s.bonusRewards ?? [])])),
    ...[...content.quests, ...content.events.flatMap((e) => e.quests)].flatMap((q) => q.rewards),
    ...content.offers.filter((o) => o.price.currency === 'buttons').flatMap((o) => o.grants),
  ];
}

export function pagesWithoutAWay(content: GameContent): SpeciesId[] {
  const given = presents(content);
  const found = onTheMap(content);
  for (const g of given) if (g.type === 'creature' || g.type === 'meet' || g.type === 'seed') found.add(g.speciesId);
  for (const s of content.realms.flatMap((r) => r.stages))
    if (s.match?.guardian) found.add(s.match.foes.at(-1)!.speciesId);

  const things = new Set(given.flatMap((g) => (g.type === 'item' ? [g.id] : [])));
  // the wells of a globe hold what its own creatures wait for
  const inWells = (id: SpeciesId): boolean => content.realmById.has(content.speciesById.get(id)!.realm);
  for (let before = -1; before !== found.size; ) {
    before = found.size;
    for (const id of [...found]) {
      const grows = content.speciesById.get(id)?.glowUp;
      if (grows && (!grows.item || things.has(grows.item) || inWells(id))) found.add(grows.to);
    }
  }
  return content.species.map((s) => s.id).filter((id) => !found.has(id));
}
