/**
 * A tiny world for rule tests: two globes, two festivals, a handful of things. Authors can change the real content
 * without breaking a rule test, and every number that a test talks about can be read right here.
 */
import type {
  CosmeticDef,
  ElementId,
  EventDef,
  GameContent,
  Grant,
  ItemDef,
  ItemEffect,
  LiveConfig,
  Objective,
  OfferDef,
  QuestDef,
  Rarity,
  RawContent,
  RealmDef,
  Species,
  StageDef,
} from '../../src/index.ts';
import { createContent, ELEMENTS, MOODS, SEALS } from '../../src/index.ts';

let no = 0;
const being = (id: string, element: ElementId, rarity: Rarity, more: Partial<Species> = {}): Species => {
  const i = no++;
  return {
    no: i + 1,
    id,
    name: id,
    element,
    mood: MOODS[i % MOODS.length]!,
    seal: SEALS[i % SEALS.length]!,
    rarity,
    realm: 'meadow',
    line: id,
    stage: 1,
    treat: 'apple',
    ring: 0,
    moment: 'A moment.',
    mischief: 'A prank.',
    gift: 'A gift.',
    askTogether: 'And you?',
    trick: { id: 'spin', name: 'Spin' },
    stats: { heart: 50, glow: 50, zip: 50 },
    tint: ['#ffffff', '#000000'],
    ...more,
  };
};

/** In the meadow: a common one of every element, called like the element, and some rarer friends. */
const species: Species[] = [
  ...ELEMENTS.map((e) => being(e, e, 'common', e === 'dream' ? { daypart: 'night' } : {})),
  being('sprout', 'bloom', 'common', { glowUp: { to: 'sapling', hearts: 1, thread: 50 }, treat: 'berry' }),
  being('sapling', 'bloom', 'uncommon', {
    line: 'sprout',
    stage: 2,
    glowUp: { to: 'oak', hearts: 3, thread: 100, item: 'moon-button', when: 'together' },
  }),
  being('oak', 'bloom', 'rare', { line: 'sprout', stage: 3 }),
  being('pond', 'splash', 'uncommon', { ring: 1 }),
  being('kite', 'breeze', 'rare', { ring: 2 }),
  being('comet', 'shine', 'epic', { ring: 2 }),
  being('meadow-guardian', 'pebble', 'epic', { role: 'guardian' }),
  being('meadow-legend', 'dream', 'legendary', { ring: 2 }),
  ...(['splash', 'breeze', 'tune'] as const).map((e) => being(`harbor-${e}`, e, 'common', { realm: 'harbor' })),
  being('harbor-pearl', 'splash', 'rare', { realm: 'harbor', ring: 2 }),
  being('harbor-guardian', 'tune', 'epic', { realm: 'harbor', role: 'guardian' }),
  being('harbor-legend', 'splash', 'legendary', { realm: 'harbor', ring: 2 }),
  being('snowflake', 'frost', 'common', { realm: 'festival', eventId: 'winter' }),
  being('winter-legend', 'shine', 'legendary', { realm: 'festival', eventId: 'winter' }),
  being('tadpole', 'splash', 'uncommon', { realm: 'festival', eventId: 'spring' }),
];

const thing = (id: string, kind: ItemDef['kind'], effect: ItemEffect, more: Partial<ItemDef> = {}): ItemDef => ({
  id,
  name: id,
  plural: `${id}s`,
  description: 'A thing.',
  kind,
  rarity: 'common',
  effect,
  icon: id,
  ...more,
});

const items: ItemDef[] = [
  thing('apple', 'treat', { type: 'treat', power: 15 }),
  thing('berry', 'treat', { type: 'treat', power: 15 }),
  thing('fireflies', 'light', { type: 'light', amount: 5 }, { dailyCap: 3 }),
  thing('chime', 'chime', { type: 'chime', minutes: 30, everyMeters: 90 }),
  thing('cozy-chime', 'chime', { type: 'chime', minutes: 30, everyMeters: 100, element: 'cozy' }),
  thing('seed-small', 'seed', { type: 'seed', pool: 'small', meters: 800 }),
  thing('blanket', 'boost', { type: 'boost', stat: 'hearts', multiplier: 2, minutes: 30 }),
  thing('thimble', 'boost', { type: 'boost', stat: 'thread', multiplier: 2, minutes: 30 }),
  thing('moon-button', 'glowup', { type: 'glowup' }),
  thing('glass', 'finder', { type: 'finder', radiusM: 340, minutes: 15 }),
  thing('ride', 'ride', { type: 'ride', ring: 2 }, { dailyCap: 2 }),
  thing('key', 'gate', { type: 'gate' }, { dailyCap: 1 }),
  thing('memory', 'memory', { type: 'memory' }),
];

const look = (id: string, source: CosmeticDef['source'], more: Partial<CosmeticDef> = {}): CosmeticDef => ({
  id,
  slot: 'hat',
  name: id,
  description: 'A look.',
  rarity: 'common',
  source,
  style: {},
  ...more,
});

const cosmetics: CosmeticDef[] = [
  look('hat-first', 'starter'),
  look('hat-shop', 'shop'),
  look('hat-level', 'level', { unlockLevel: 2 }),
  look('lantern-gold', 'shop', { slot: 'lantern' }),
];

const buttons = (amount: number): Grant => ({ type: 'buttons', amount });
const offer = (id: string, price: OfferDef['price'], grants: Grant[], more: Partial<OfferDef> = {}): OfferDef => ({
  id,
  section: price.currency === 'real' ? 'family' : 'supplies',
  name: id,
  description: 'An offer.',
  icon: id,
  price,
  grants,
  ...more,
});

const offers: OfferDef[] = [
  offer('apples', { currency: 'buttons', amount: 20 }, [{ type: 'item', id: 'apple', qty: 5 }]),
  offer('chimes', { currency: 'buttons', amount: 30 }, [{ type: 'item', id: 'chime', qty: 1 }], { dailyCap: 2 }),
  offer('hat', { currency: 'buttons', amount: 40 }, [{ type: 'cosmetic', id: 'hat-shop' }], { lifetimeCap: 1 }),
  offer('pot', { currency: 'buttons', amount: 50 }, [{ type: 'pot' }]),
  offer('big-pot', { currency: 'buttons', amount: 50 }, [{ type: 'pot' }], { minLevel: 5 }),
  offer('snow-globe', { currency: 'buttons', amount: 10 }, [buttons(1)], { eventId: 'winter' }),
  offer('rides', { currency: 'real', cents: 199 }, [
    { type: 'item', id: 'ride', qty: 5 },
    { type: 'item', id: 'key', qty: 2 },
  ]),
  offer('gold', { currency: 'real', cents: 199 }, [{ type: 'cosmetic', id: 'lantern-gold' }], { lifetimeCap: 1 }),
  offer('pass', { currency: 'real', cents: 499 }, [{ type: 'pass', days: 30 }]),
  offer('comet-seed', { currency: 'real', cents: 299 }, [{ type: 'seed', speciesId: 'comet', meters: 1000 }]),
];

const quest = (id: string, tier: QuestDef['tier'], objective: Objective, rewards: Grant[]): QuestDef => ({
  id,
  tier,
  title: id,
  text: 'A quest.',
  objective,
  rewards,
});

const quests: QuestDef[] = [
  quest('walk', 'walk', { kind: 'walk', meters: 1000 }, [buttons(10)]),
  quest('clear', 'purify', { kind: 'purify', count: 1 }, [buttons(11)]),
  quest('feed', 'care', { kind: 'feed', count: 1 }, [buttons(12)]),
  quest('two', 'together', { kind: 'together', count: 1 }, [buttons(13)]),
  quest('family-walk', 'family', { kind: 'walk', meters: 2000 }, [buttons(100)]),
];

const winter: EventDef = {
  id: 'winter',
  name: 'Winter Lights',
  tagline: 'Lights.',
  description: 'Across New Year.',
  window: { start: '12-20', end: '01-06' },
  theme: { icon: 'snow' },
  species: ['snowflake', 'winter-legend'],
  spawnShare: 0.3,
  quests: [
    { ...quest('winter-walk', 'event', { kind: 'walk', meters: 500 }, [buttons(20)]), order: 1, eventId: 'winter' },
    {
      ...quest('winter-last', 'event', { kind: 'purify', count: 2 }, [{ type: 'meet', speciesId: 'winter-legend' }]),
      order: 2,
      eventId: 'winter',
    },
  ],
};
const spring: EventDef = {
  ...winter,
  id: 'spring',
  name: 'Spring',
  window: { start: '04-01', end: '04-14' },
  species: ['tadpole'],
  quests: [quest('spring-walk', 'event', { kind: 'walk', meters: 500 }, [buttons(21)])],
};

const stage = (id: string, goals: Objective[], more: Partial<StageDef> = {}): StageDef => ({
  id,
  title: id,
  kind: 'walk',
  goals,
  rewards: [buttons(5)],
  ...more,
});
const cheer = (id: string, foes: string[], more: { guardian?: boolean } = {}) => ({
  id,
  name: id,
  foes: foes.map((speciesId) => ({ speciesId, level: 1 })),
  ...more,
});

const realm = (id: string, order: number, stages: StageDef[], more: Partial<RealmDef> = {}): RealmDef => ({
  id,
  order,
  name: id,
  tagline: 'A globe.',
  description: 'A globe for tests.',
  theme: {
    sky: ['#ffffff', '#ffffff'],
    ground: '#ffffff',
    groundAlt: '#ffffff',
    path: '#ffffff',
    water: '#ffffff',
    accent: '#ffffff',
    fog: '#ffffff',
    particles: 'petals',
    music: 'none',
  },
  elements: [...ELEMENTS],
  rule: 'none',
  guardian: `${id}-guardian`,
  wellName: 'Well',
  intro: [],
  outro: [],
  props: [],
  stages,
  ...more,
});

/** harbor comes first in the list on purpose: the order of the data must not matter. */
const realms: RealmDef[] = [
  realm('harbor', 2, [stage('h-walk', [{ kind: 'walk', meters: 300 }])], { unlockAfter: 'meadow', rule: 'tide' }),
  realm('meadow', 1, [
    stage('m-walk', [{ kind: 'walk', meters: 200 }], {
      bonus: [
        { kind: 'purify', count: 1 },
        { kind: 'well', count: 1 },
      ],
      bonusRewards: [{ type: 'thread', amount: 77 }],
    }),
    stage('m-clear', [{ kind: 'purify', count: 2 }], { bonus: [{ kind: 'together', count: 1 }] }),
    stage(
      'm-match',
      [
        { kind: 'walk', meters: 100 },
        { kind: 'match', count: 1 },
      ],
      {
        kind: 'match',
        match: cheer('m-match', ['cozy']),
      },
    ),
    stage(
      'm-guardian',
      [
        { kind: 'match', count: 1 },
        { kind: 'purify', count: 1, speciesId: 'meadow-guardian' },
      ],
      { kind: 'guardian', match: cheer('m-guardian', ['cozy', 'meadow-guardian'], { guardian: true }) },
    ),
  ]),
];

export const toyRaw: RawContent = {
  species,
  realms,
  items,
  cosmetics,
  offers,
  events: [winter, spring],
  quests,
  seedPools: [{ id: 'small', name: 'Small', species: ['cozy', 'play'] }],
  starters: ['cozy', 'sprout'],
};

export const toy: GameContent = createContent(toyRaw);
export const toyWith = (live: Partial<LiveConfig>, change: Partial<RawContent> = {}): GameContent =>
  createContent({ ...toyRaw, ...change }, live);
