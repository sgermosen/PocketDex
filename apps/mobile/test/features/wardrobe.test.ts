import { content } from '@game/content';
import type { CosmeticId, GameContent, OfferDef, PlayerState } from '@game/core';
import { COSMETIC_SLOTS, DEFAULT_AVATAR, execute, newPlayer } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Worn } from '../../src/features/wardrobe/drawers.ts';
import {
  canDressUp,
  comesOff,
  DRESSED,
  drawerOf,
  dressUp,
  firstDrawer,
  inOrder,
  originOf,
  surprise,
  wear,
  wornIn,
} from '../../src/features/wardrobe/drawers.ts';

const NOW = Date.parse('2026-05-25T15:00Z');
/** The seven that only real money can buy, and the lantern of the pass. */
const PAID = [
  'globe-starry',
  'hat-supporter',
  'lantern-golden',
  'lantern-toast',
  'outfit-bee',
  'outfit-dragon',
  'pack-cloud',
  'ribbon-rainbow',
];
const player = (more: readonly CosmeticId[] = [], equipped: Worn = {}): PlayerState => {
  const fresh = newPlayer(content, { id: 'p1', now: NOW, guest: true });
  return { ...fresh, wardrobe: { owned: [...fresh.wardrobe.owned, ...more], equipped } };
};
const look = (id: string) => content.cosmeticById.get(id)!;
const idsIn = (state: PlayerState, inside: GameContent = content): string[] =>
  COSMETIC_SLOTS.flatMap((slot) => drawerOf(slot, state, inside).map((thing) => thing.look.id));

describe('where a look comes from', () => {
  it('is known for everything but what everybody has and what costs real money', () => {
    const nowhere = content.cosmetics.filter((one) => !originOf(one, content)).map(({ id }) => id);
    expect(nowhere.sort()).toEqual([...PAID, 'globe-classic', 'lantern-classic', 'ribbon-silver'].sort());
  });

  it('is the stall, a level, a stage or a festival', () => {
    expect(originOf(look('hat-frog'), content)).toEqual({ kind: 'stall' });
    expect(originOf(look('hat-paper-crown'), content)).toEqual({ kind: 'level', level: 6 });
    expect(originOf(look('hat-bobble'), content)).toMatchObject({
      kind: 'stage',
      realm: { name: 'Cozy Hollow' },
      stage: { title: 'The Long Scarf' },
    });
    expect(originOf(look('hat-sprout'), content)).toMatchObject({
      kind: 'festival',
      event: { name: 'Seed and Spark' },
    });
  });

  it('is the festival when the stall has it only then', () => {
    const offers = content.offers.map(
      (offer): OfferDef =>
        offer.grants.some((grant) => grant.type === 'cosmetic' && grant.id === 'hat-frog')
          ? { ...offer, eventId: 'seed-spark' }
          : offer,
    );
    const event = content.events[0]!;
    const inside = { ...content, offers, eventById: new Map([['seed-spark', event]]) };
    expect(originOf(look('hat-frog'), inside)).toEqual({ kind: 'festival', event });
  });
});

describe('a drawer', () => {
  it('never shows what only a purse can open, until it is owned', () => {
    expect(idsIn(player()).filter((id) => PAID.includes(id))).toEqual([]);
    expect(idsIn(player())).toHaveLength(content.cosmetics.length - PAID.length);
    const rich = player(PAID);
    expect(idsIn(rich)).toHaveLength(content.cosmetics.length);
    for (const id of PAID)
      expect(drawerOf(look(id).slot, rich, content).find((thing) => thing.look.id === id)).toMatchObject({
        state: 'owned',
        origin: null,
      });
  });

  it('has what is there in front, both parts in the order of the content', () => {
    const hats = drawerOf('hat', player(['hat-chef', 'hat-party'], { hat: 'hat-chef' }), content);
    expect(hats.slice(0, 3).map((thing) => [thing.look.id, thing.state])).toEqual([
      ['hat-party', 'owned'],
      ['hat-chef', 'worn'],
      ['hat-sun', 'asleep'],
    ]);
    const asleep = hats.slice(2).map((thing) => content.cosmetics.indexOf(thing.look));
    expect(asleep).toEqual([...asleep].sort((a, b) => a - b));
    // whoever still sleeps can be asked where
    for (const { state, origin } of hats) if (state === 'asleep') expect(origin).not.toBeNull();
  });

  it('keeps its order while it is open', () => {
    const before = player();
    const order = drawerOf('hat', before, content).map((thing) => thing.look.id);
    const after = drawerOf('hat', player(['hat-frog', 'hat-supporter'], { hat: 'hat-frog' }), content);
    expect(after[0]!.look.id).toBe('hat-frog');
    const shown = inOrder(after, order);
    expect(shown.map((thing) => thing.look.id)).toEqual([...order, 'hat-supporter']);
    expect(shown.find((thing) => thing.look.id === 'hat-frog')!.state).toBe('worn');
  });

  it('lives with things that this version of the app does not know', () => {
    const later = player(['hat-of-tomorrow'], { hat: 'hat-of-tomorrow', lantern: 'lantern-of-tomorrow' });
    for (const slot of ['hat', 'lantern'] as const) {
      const things = drawerOf(slot, later, content);
      expect(things.length).toBeGreaterThan(3);
      expect(things.some(({ state }) => state === 'worn')).toBe(false);
    }
    expect(Object.values(dressUp(later, content, 3))).not.toContain('hat-of-tomorrow');
  });

  it('knows that nobody walks without a lantern, a ribbon and a glass', () => {
    expect(COSMETIC_SLOTS.filter((slot) => !comesOff(slot))).toEqual(['lantern', 'ribbon', 'globe']);
    const fresh = player();
    expect(COSMETIC_SLOTS.map((slot) => wornIn(slot, fresh))).toEqual([
      null,
      null,
      null,
      'lantern-classic',
      'ribbon-silver',
      null,
      'globe-classic',
    ]);
    for (const slot of COSMETIC_SLOTS) {
      const id = wornIn(slot, fresh);
      if (id) expect(look(id)).toMatchObject({ slot, source: 'starter' });
    }
  });

  it('is open at the beginning where something can be done', () => {
    expect(firstDrawer(player(), content)).toBe('me');
    expect(firstDrawer(player(['pack-leaf', 'trail-leaves']), content)).toBe('pack');
    expect(firstDrawer(player(['lantern-jar']), content)).toBe('lantern');
  });
});

describe('putting on', () => {
  it('changes one thing, and nothing makes no new figure', () => {
    const worn = { hat: 'hat-frog', lantern: 'lantern-jar' };
    expect(wear(worn, { hat: 'hat-sun' })).toEqual({ hat: 'hat-sun', lantern: 'lantern-jar' });
    expect(wear(worn, { hat: null })).toEqual({ lantern: 'lantern-jar' });
    expect(wear(worn, { hat: 'hat-frog', pack: null })).toBe(worn);
    expect(worn).toEqual({ hat: 'hat-frog', lantern: 'lantern-jar' });
  });
});

describe('the dice', () => {
  const some = ['hat-sun', 'hat-frog', 'outfit-bee', 'pack-leaf', 'lantern-jar', 'trail-leaves', 'globe-berry'];

  it('take only what is owned, the rules agree, and every throw can be seen', () => {
    let state = player(some);
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const dress = dressUp(state, content, seed);
      const before = state.wardrobe.equipped;
      for (const slot of DRESSED) {
        const id = dress[slot] ?? null;
        const answer = execute(state, { type: 'wardrobe.equip', slot, id }, { now: NOW, tz: 0, content });
        if (!answer.ok) throw new Error(`${slot} ${id}: ${answer.error}`);
        state = answer.state;
        seen.add(`${slot} ${id}`);
      }
      expect(state.wardrobe.equipped).toEqual(wear(before, dress));
      const visible = DRESSED.filter(
        (slot) => (wornIn(slot, { wardrobe: { owned: [], equipped: before } }) ?? null) !== wornIn(slot, state),
      );
      expect(visible.length, `seed ${seed}`).toBeGreaterThan(0);
    }
    expect([...seen].sort()).toEqual(
      [
        'hat null',
        'hat hat-sun',
        'hat hat-frog',
        'outfit null',
        'outfit outfit-bee',
        'pack null',
        'pack pack-leaf',
        'lantern lantern-classic',
        'lantern lantern-jar',
      ].sort(),
    );
  });

  it('are only there when they can do something', () => {
    expect(canDressUp(player(), content)).toBe(false);
    expect(canDressUp(player(['trail-leaves', 'globe-berry']), content)).toBe(false);
    expect(canDressUp(player(['hat-sun']), content)).toBe(true);
    expect(dressUp(player(), content, 1)).toEqual({ hat: null, outfit: null, pack: null, lantern: 'lantern-classic' });
  });

  it('do not throw away what only a newer version of the app knows', () => {
    const later = player(['hat-sun', 'hat-of-tomorrow'], { hat: 'hat-of-tomorrow' });
    expect(canDressUp(later, content)).toBe(false);
    expect(dressUp(player([...some, 'hat-of-tomorrow'], { hat: 'hat-of-tomorrow' }), content, 5)).not.toHaveProperty(
      'hat',
    );
  });

  it('leave the person alone', () => {
    const own = { ...DEFAULT_AVATAR, aid: 'wheelchair', skin: 's7', body: 'tall' } as const;
    for (let seed = 0; seed < 200; seed++) {
      const next = surprise(own, seed);
      expect(next).toMatchObject({ aid: 'wheelchair', skin: 's7', body: 'tall' });
      expect(next.hair).not.toBe(own.hair);
      expect(next).toEqual(surprise(own, seed));
    }
  });
});
