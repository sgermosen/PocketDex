/** Nobody gets stuck: every page and every globe of the shipped content can be reached on foot, without paying. */
import { createContent } from '@game/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { content, rawContent } from '../src/index.ts';
import type { FamilyResult } from './family/index.ts';
import { LONG_ROADS, pagesWithoutAWay, playFamily } from './family/index.ts';

describe('the album', () => {
  it('has a way to every page that costs no money', () => {
    expect(pagesWithoutAWay(content)).toEqual([]);
  });

  it('would miss the friends of a festival that nobody celebrates any more', () => {
    const [gone, ...events] = rawContent.events;
    const lost = pagesWithoutAWay(createContent({ ...rawContent, events }));
    expect(lost).toEqual(rawContent.species.filter((s) => s.eventId === gone!.id).map((s) => s.id));
    expect(lost.length).toBeGreaterThan(0);
  });

  it('would miss whoever is only sold for money', () => {
    const [first] = rawContent.events[0]!.species;
    const events = rawContent.events.map((e) => ({ ...e, species: e.species.filter((id) => id !== first) }));
    const shop = { id: 'x', section: 'family', name: 'x', description: 'x', icon: 'x' } as const;
    const sells = {
      price: { currency: 'real', cents: 99 },
      grants: [{ type: 'creature', speciesId: first! }],
    } as const;
    const offers = [...rawContent.offers, { ...shop, ...sells, grants: [...sells.grants] }];
    expect(pagesWithoutAWay(createContent({ ...rawContent, events, offers }))).toContain(first);
  });
});

describe('a child of eight who goes out every day and never pays', () => {
  let child: FamilyResult;
  beforeAll(() => {
    const free = (id: string, p: Pick<FamilyResult, 'state'>) => !!p.state.realms[id]?.cleared;
    const done = (p: Pick<FamilyResult, 'state'>) => content.realms.every((r) => free(r.id, p));
    child = playFamily(content, LONG_ROADS[0], 1, 250, { until: done })[0]!;
  }, 180_000);

  it('frees every globe, one after the other', () => {
    const days = content.realms.map((r) => child.diary.globes[r.id] ?? Number.NaN);
    expect(
      days.every((day, i) => day > (days[i - 1] ?? 0)),
      days.join(' '),
    ).toBe(true);
    for (const realm of content.realms) {
      const { stage, stages } = child.state.realms[realm.id]!;
      expect(stage, realm.id).toBe(realm.stages.length);
      expect(realm.stages.filter((s) => !stages[s.id]?.cleared)).toEqual([]);
    }
  });

  it('wins every Cheer-Off after a few tries at most', () => {
    const cheerOffs = content.realms.flatMap((r) => r.stages.filter((s) => s.match).map((s) => s.id));
    expect(Object.keys(child.diary.won).sort()).toEqual(cheerOffs.sort());
    expect(Math.max(...Object.values(child.diary.tries))).toBeLessThanOrEqual(8);
  });

  it('has most of the album by then, and no reason to stop', () => {
    const { pages } = child.diary;
    expect(pages.at(-1)).toBeGreaterThan(content.species.length * 0.6);
    expect(pages.at(-1)).toBeLessThan(content.species.length);
  });
});

describe('the path of a globe', () => {
  const total = (realm: (typeof content.realms)[number]): number =>
    realm.stages.flatMap((s) => s.goals).reduce((n, o) => n + (o.kind === 'walk' ? o.meters : 0), 0);

  it('asks nobody for more than three walks of a four-year-old at one gate', () => {
    const gates = content.realms.flatMap((r) => r.stages.flatMap((s) => s.goals.map((o) => ({ stage: s.id, o }))));
    expect(gates.filter(({ o }) => o.kind === 'walk' && o.meters > 2100)).toEqual([]);
  });

  it('is walked in about four weeks: eight kilometres of gates at most, all stages together', () => {
    expect(content.realms.filter((r) => total(r) > 8000).map((r) => `${r.id}: ${total(r)} m`)).toEqual([]);
  });
});

describe('the shelves', () => {
  const thing = (id: string) => content.itemById.get(id)!;

  it('sell nothing that is left to luck, for buttons or for money', () => {
    const lucky = content.offers.filter((o) =>
      o.grants.some((g) => g.type === 'item' && ['seed', 'memory'].includes(thing(g.id).effect.type)),
    );
    expect(lucky.map((o) => o.id)).toEqual([]);
  });

  it('sell for money only looks, more room in the lantern and a way through a rainy day', () => {
    const sold = content.offers.filter((o) => o.price.currency === 'real').flatMap((o) => o.grants);
    const kinds = new Set(sold.map((g) => (g.type === 'item' ? thing(g.id).effect.type : g.type)));
    // a ride replaces the rain. A key would open a gate on a dry day as well, so nobody can buy one
    expect([...kinds].sort()).toEqual(['cosmetic', 'pass', 'ride']);
  });
});
