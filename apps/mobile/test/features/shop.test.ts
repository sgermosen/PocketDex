import { content } from '@game/content';
import type { Clock, GameContent, OfferDef, PlayerState } from '@game/core';
import { activeEvents, BALANCE, COSMETIC_SLOTS, execute, newPlayer } from '@game/core';
import { describe, expect, it } from 'vitest';
import { insideOf, lookOf, shelfFor, shelfOf, shelves, stateOf } from '../../src/features/shop/shelves.ts';

const at = (time: string): Clock => ({ now: Date.parse(`${time}Z`), tz: 0 });
const MAY = at('2026-05-25T15:00');
const OCTOBER = at('2026-10-31T15:00');

const player = (buttons: number, patch: Partial<PlayerState> = {}): PlayerState => {
  const fresh = newPlayer(content, { id: 'p1', now: MAY.now, guest: true });
  return { ...fresh, wallet: { ...fresh.wallet, buttons }, ...patch };
};
const offer = (id: string): OfferDef => content.offerById.get(id)!;
const buy = (state: PlayerState, id: string, clock: Clock, inside: GameContent = content): PlayerState => {
  const result = execute(state, { type: 'shop.buy', offer: id }, { now: clock.now, tz: clock.tz, content: inside });
  if (!result.ok) throw new Error(result.error);
  return result.state;
};
const withOffers = (...more: OfferDef[]): GameContent => {
  const offers = [...content.offers, ...more];
  const offerById = new Map(offers.map((one) => [one.id, one]));
  return { ...content, offers, offerById, allOffersById: offerById };
};
const ids = (inside: GameContent, clock: Clock): string[] =>
  shelves(inside, clock).flatMap((shelf) => shelf.offers.map(({ id }) => id));

describe('the shelves', () => {
  it('hold everything that costs buttons exactly once, and nothing that costs real money', () => {
    const buttons = content.offers.filter(({ price }) => price.currency === 'buttons').map(({ id }) => id);
    expect(buttons.length).toBeGreaterThan(30);
    expect(ids(content, MAY).sort()).toEqual(buttons.sort());
    for (const one of content.offers.filter(({ price }) => price.currency === 'real'))
      expect(shelfOf(one, content), one.id).toBeNull();
  });

  it('sort by what a thing is for', () => {
    const stall = Object.fromEntries(
      shelves(content, MAY).map((shelf) => [shelf.id, shelf.offers.map(({ id }) => id)]),
    );
    expect(Object.keys(stall)).toEqual(['treats', 'helpers', 'garden', 'clothes']);
    expect(stall.treats).toEqual(['treat-basket', 'bakery-basket', 'market-basket']);
    expect(stall.helpers).toEqual(['firefly-jar', 'wind-chime', 'looking-glass', 'picnic-blanket', 'silver-thimble']);
    expect(stall.garden).toEqual(['second-pot', 'third-pot']);
    const drawers = shelves(content, MAY)
      .at(-1)!
      .offers.map((one) => COSMETIC_SLOTS.indexOf(lookOf(one, content)!.slot));
    expect(drawers).toEqual([...drawers].sort((a, b) => a - b));
    expect(drawers).toHaveLength(content.offers.filter(({ section }) => section === 'wardrobe').length);
  });

  it('are the same on every day, and for whoever is rich', () => {
    expect(ids(content, at('2026-05-26T08:00'))).toEqual(ids(content, MAY));
    expect(ids(content, at('2027-02-11T20:00'))).toEqual(ids(content, MAY));
  });

  it('show a thing of a festival while the festival is on, and a seed in the garden', () => {
    const festival = activeEvents(content, OCTOBER)[0]!;
    expect(activeEvents(content, MAY).map(({ id }) => id)).not.toContain(festival.id);
    const base = { description: '', icon: 'gift', price: { currency: 'buttons', amount: 50 } } as const;
    const pumpkin: OfferDef = {
      ...base,
      id: 'festival-seed',
      name: 'A seed',
      section: 'seeds',
      eventId: festival.id,
      grants: [{ type: 'item', id: 'seed-small', qty: 1 }],
    };
    const more = withOffers(pumpkin);
    expect(shelfOf(pumpkin, more)).toBe('garden');
    expect(ids(more, MAY)).not.toContain('festival-seed');
    expect(ids(more, OCTOBER)).toContain('festival-seed');
    expect(stateOf(pumpkin, player(500), more, MAY)).toBeNull();
    expect(stateOf(pumpkin, player(500), more, OCTOBER)).toEqual({ is: 'open' });
  });

  it('leave out a shelf with nothing on it', () => {
    const bare = { ...content, offers: content.offers.filter(({ section }) => section === 'wardrobe') };
    expect(shelves(bare, MAY).map(({ id }) => id)).toEqual(['clothes']);
    expect(shelves({ ...content, offers: [] }, MAY)).toEqual([]);
  });

  it('open where somebody was sent', () => {
    expect(
      [undefined, { shelf: 'supplies' }, { shelf: 'seeds' }, { shelf: 'wardrobe' }].map((p) => shelfFor(p as never)),
    ).toEqual(['treats', 'treats', 'garden', 'clothes']);
  });
});

describe('what can be done with a thing', () => {
  const state = (id: string, who: PlayerState, clock = MAY) => stateOf(offer(id), who, content, clock);

  it('knows every answer of the rules', () => {
    expect(state('treat-basket', player(60))).toEqual({ is: 'open' });
    expect(state('treat-basket', player(36))).toEqual({ is: 'saving', missing: 24 });
    expect(state('second-pot', player(3000))).toEqual({ is: 'asleep', level: 4 });
    expect(state('second-pot', player(599, { level: 4 }))).toEqual({ is: 'saving', missing: 1 });
    expect(state('second-pot', buy(player(3000, { level: 4 }), 'second-pot', MAY))).toEqual({ is: 'yours' });
    expect(state('wardrobe-hat-sun', buy(player(3000), 'wardrobe-hat-sun', MAY))).toEqual({ is: 'yours' });
    // came as a present, or from a level
    const { wardrobe } = player(0);
    expect(
      state('wardrobe-hat-sun', player(0, { wardrobe: { ...wardrobe, owned: [...wardrobe.owned, 'hat-sun'] } })),
    ).toEqual({ is: 'yours' });
    expect(state('keeper-pass-30', player(3000))).toBeNull();
    expect(stateOf({ ...offer('treat-basket'), id: 'gone' }, player(3000), content, MAY)).toBeNull();
  });

  it('two jars are enough for a day, and midnight begins a new one', () => {
    const evening = at('2026-05-25T23:58');
    const twice = buy(buy(player(3000), 'firefly-jar', evening), 'firefly-jar', evening);
    expect(state('firefly-jar', twice, at('2026-05-25T23:59'))).toEqual({ is: 'enough' });
    expect(state('firefly-jar', twice, at('2026-05-26T00:01'))).toEqual({ is: 'open' });
  });

  it('never promises what the rules refuse, and asks without changing anything', () => {
    for (const buttons of [0, 100, 300, 10_000])
      for (const level of [1, 4, 10]) {
        const who = player(buttons, { level });
        const before = structuredClone(who);
        for (const { offers } of shelves(content, MAY))
          for (const one of offers) {
            const { ok } = execute(who, { type: 'shop.buy', offer: one.id }, { ...MAY, content });
            expect(stateOf(one, who, content, MAY)?.is === 'open', one.id).toBe(ok);
          }
        expect(who).toEqual(before);
      }
  });

  it('both pots are there for whoever has walked far enough, once each', () => {
    let who = player(10_000, { level: 10 });
    who = buy(buy(who, 'second-pot', MAY), 'third-pot', MAY);
    expect(who.pots).toHaveLength(BALANCE.garden.startPots + 2);
    expect(state('third-pot', who)).toEqual({ is: 'yours' });
  });
});

it('a basket shows every treat, each with its own picture and name', () => {
  const inside = insideOf(offer('market-basket'), content);
  expect(inside.map(({ name }) => name)).toContain('Mango Cube');
  expect(new Set(inside.map(({ icon }) => icon)).size).toBe(6);
  expect(insideOf(offer('second-pot'), content)).toEqual([{ icon: 'pot', name: 'Second Dream Pot', count: 1 }]);
  expect(insideOf(offer('wardrobe-hat-sun'), content)).toMatchObject([{ icon: 'slot-hat', count: 1 }]);
});
