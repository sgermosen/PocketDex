/** One example for every kind of mistake that the content check knows. The first ones are in validate.test.ts. */
import type { Grant, Objective, RawContent, StageDef } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Break } from './support/break.ts';
import { first, problemsAfter } from './support/break.ts';

type Mistake = [name: string, breakIt: Break, message: string];

const plant = <T extends object>(target: T, wrong: Partial<Record<keyof T, unknown>>): T =>
  Object.assign(target, wrong);
const somebody = (raw: RawContent) => raw.species[0]!;
const grows = (raw: RawContent) => first(raw.species, (s) => !!s.glowUp).glowUp!;
const globe = (raw: RawContent) => raw.realms[0]!;
const stage = (raw: RawContent, fits: (s: StageDef) => boolean = () => true) => first(globe(raw).stages, fits);
const cheerOff = (raw: RawContent) => stage(raw, (s) => !!s.match && !s.match.guardian);
const goal =
  (wrong: object): Break =>
  (raw) =>
    plant(stage(raw), { goals: [wrong as Objective] });
const present =
  (wrong: Grant): Break =>
  (raw) =>
    stage(raw).rewards.push(wrong);
/** Somebody who may be changed without breaking the rules of a globe. */
const wild = (raw: RawContent) =>
  first(raw.species, (s) => s.realm === globe(raw).id && (s.role ?? 'wild') === 'wild' && !s.glowUp);

const check = (mistakes: Mistake[]): void =>
  void it.each(mistakes)('%s', (_, breakIt, message) => {
    expect(problemsAfter(breakIt).join('\n')).toContain(message);
  });

describe('the check of the creatures refuses', () => {
  check([
    ['a creature without a moment', (raw) => plant(somebody(raw), { moment: '  ' }), 'moment: is empty'],
    ['one id for two', (raw) => plant(raw.species[1]!, { id: somebody(raw).id }), 'exists twice'],
    [
      'an id that is no file name',
      (raw) => plant(somebody(raw), { id: 'My Creature' }),
      'must use lower-case letters, digits and dashes',
    ],
    ['an unknown element', (raw) => plant(somebody(raw), { element: 'fire' }), 'unknown element fire'],
    ['an unknown mood', (raw) => plant(somebody(raw), { mood: 'hungry' }), 'unknown mood hungry'],
    ['an unknown ribbon', (raw) => plant(somebody(raw), { seal: 'octopus' }), 'unknown ribbon octopus'],
    ['an unknown rarity', (raw) => plant(somebody(raw), { rarity: 'mythic' }), 'unknown rarity mythic'],
    ['an unknown trick', (raw) => plant(somebody(raw).trick, { id: 'explode' }), 'unknown trick explode'],
    ['an unknown globe', (raw) => plant(somebody(raw), { realm: 'atlantis' }), 'unknown globe atlantis'],
    [
      'an unknown festival',
      (raw) =>
        plant(
          first(raw.species, (s) => !!s.eventId),
          { eventId: 'nothing-day' },
        ),
      'unknown festival nothing-day',
    ],
    [
      'a colour that is no colour',
      (raw) => plant(somebody(raw), { tint: ['red', '#ffffff'] }),
      'tint must be two hex colours',
    ],
    [
      'a Glow-Up into nobody',
      (raw) => plant(grows(raw), { to: 'nobody' }),
      'glows up into an unknown creature "nobody"',
    ],
    ['a Glow-Up with six hearts', (raw) => plant(grows(raw), { hearts: 6 }), 'Glow-Up needs 1 to 5 hearts'],
    ['a Glow-Up for nothing', (raw) => plant(grows(raw), { hearts: 0 }), 'Glow-Up needs 1 to 5 hearts'],
    [
      'a keepsake that is something else',
      (raw) => plant(grows(raw), { item: first(raw.items, (i) => i.kind === 'treat').id }),
      'is not a Glow-Up keepsake',
    ],
    ['two creatures on one album page', (raw) => plant(raw.species[1]!, { no: somebody(raw).no }), 'is used twice'],
    [
      'a first friend who is grown up',
      (raw) => plant(raw, { starters: [grows(raw).to] }),
      'must be the first form of a family',
    ],
  ]);
});

describe('the check of the globes refuses', () => {
  const floor = (raw: RawContent) => globe(raw).theme.floor!;
  check([
    [
      'a globe without a ground of its own',
      (raw) => plant(globe(raw).theme, { floor: undefined }),
      'has no ground of its own',
    ],
    [
      'a ground that nobody can draw',
      (raw) => plant(floor(raw), { pattern: 'lava' }),
      'unknown ground "lava". There are: quilt, mown',
    ],
    [
      'a quilt of two colours',
      (raw) => plant(floor(raw), { colours: ['#aabbcc', '#ccbbaa'] }),
      'the ground "quilt" needs 4 colours',
    ],
    [
      'a ground in a colour with a name',
      (raw) => plant(floor(raw), { colours: ['red', 'sage', 'rose', 'cream'] }),
      'the colours of the ground must be hex colours',
    ],
    [
      'a globe without a guardian',
      (raw) =>
        plant(
          first(raw.species, (s) => s.id === globe(raw).guardian),
          { role: 'wild' },
        ),
      'needs exactly one guardian',
    ],
    ['two legends', (raw) => plant(wild(raw), { rarity: 'legendary' }), 'needs exactly one legend'],
    [
      'a guardian from next door',
      (raw) => plant(globe(raw), { guardian: raw.realms[1]!.guardian }),
      'does not live here',
    ],
    [
      'a way that starts nowhere',
      (raw) => plant(raw.realms[1]!, { unlockAfter: 'atlantis' }),
      'unlocks after an unknown globe "atlantis"',
    ],
    [
      'an element that is not at home here',
      (raw) =>
        plant(wild(raw), { element: first(raw.species, (s) => !globe(raw).elements.includes(s.element)).element }),
      'which is not an element of',
    ],
    ['a story told by nobody', (raw) => plant(globe(raw).intro[0]!, { speaker: 'nobody' }), 'unknown speaker "nobody"'],
    ['a stage without a goal', (raw) => plant(stage(raw), { goals: [] }), 'has no goals'],
    [
      'four stars',
      (raw) => plant(stage(raw), { bonus: [1, 2, 3].map((count) => ({ kind: 'well', count })) }),
      'has more than two bonus goals',
    ],
    [
      'a Cheer-Off goal without a Cheer-Off',
      (raw) => plant(cheerOff(raw), { match: undefined }),
      'needs both a match and a match goal',
    ],
    [
      'a Cheer-Off that is no goal',
      (raw) => plant(cheerOff(raw), { goals: [{ kind: 'well', count: 1 }] }),
      'needs both a match and a match goal',
    ],
    [
      'a Cheer-Off against nobody',
      (raw) => plant(cheerOff(raw).match!.foes[0]!, { speciesId: 'nobody' }),
      'unknown Cheer-Off guest "nobody"',
    ],
    [
      'a guardian who is not the last guest',
      (raw) => stage(raw, (s) => !!s.match?.guardian).match!.foes.reverse(),
      'must be the last guest',
    ],
    [
      'a globe that ends without its guardian',
      (raw) => globe(raw).stages.reverse(),
      'the last stage must be the guardian stage',
    ],
  ]);
});

describe('the check of the goals and presents refuses', () => {
  check([
    ['a goal of nothing', goal({ kind: 'purify', count: 0 }), 'has no target'],
    ['a walk of nothing', goal({ kind: 'walk', meters: 0 }), 'has no target'],
    ['a goal without a number', goal({ kind: 'well', count: Number.NaN }), 'has no target'],
    [
      'a goal with an unknown creature',
      goal({ kind: 'purify', count: 1, speciesId: 'nobody' }),
      'asks for an unknown creature "nobody"',
    ],
    [
      'a goal with an unknown festival',
      goal({ kind: 'purify', count: 1, eventId: 'nothing-day' }),
      'asks for an unknown festival "nothing-day"',
    ],
    ...(['purify', 'discover'] as const).map(
      (kind): Mistake => [
        `a goal in an unknown globe (${kind})`,
        goal({ kind, count: 1, realm: 'atlantis' }),
        'asks for an unknown globe "atlantis"',
      ],
    ),
    [
      'a goal that nobody fits, although every part of it is right',
      (raw) => {
        const { eventId } = first(raw.species, (s) => !!s.eventId);
        const guests = raw.species.filter((s) => s.eventId === eventId);
        const element = first(raw.species, (s) => !guests.some((g) => g.element === s.element)).element;
        plant(raw.events[0]!.quests[0]!, { objective: { kind: 'purify', count: 1, eventId, element } });
      },
      'no creature is all of this at once',
    ],
    [
      'a goal that this globe cannot fulfil',
      (raw) => {
        const element = first(raw.species, (s) => !globe(raw).elements.includes(s.element)).element;
        plant(stage(raw), { goals: [{ kind: 'purify', count: 1, element }] });
      },
      'which does not live in',
    ],
    [
      'a goal with a mood that nobody has',
      (raw) => {
        for (const s of raw.species) if (s.realm === globe(raw).id && s.mood === 'shy') s.mood = 'silly';
        plant(stage(raw), { goals: [{ kind: 'purify', count: 1, mood: 'shy' }] });
      },
      'asks for the mood "shy", which nobody in',
    ],
    ['an unknown present', present({ type: 'item', id: 'nothing', qty: 1 }), 'gives an unknown item "nothing"'],
    ['an unknown look', present({ type: 'cosmetic', id: 'nothing' }), 'gives an unknown cosmetic "nothing"'],
    ['an unknown friend', present({ type: 'creature', speciesId: 'nobody' }), 'gives an unknown creature "nobody"'],
    ['an empty present', present({ type: 'buttons', amount: 0 }), 'gives nothing'],
    ['a present that takes something away', present({ type: 'thread', amount: -5 }), 'gives nothing'],
  ]);
});

describe('the check of own soft spots refuses', () => {
  /** The first one and the next form of its family. Cozy needs sweet and frost, and grumbles at splash. */
  const family = (raw: RawContent) => {
    const from = first(raw.species, (s) => s.element === 'cozy' && !!s.softSpot && !!s.glowUp);
    return [from, first(raw.species, (s) => s.id === from.glowUp!.to)] as const;
  };
  const wish =
    (needs: string, because = 'Nobody else says this.'): Break =>
    (raw) =>
      plant(family(raw)[0], { softSpot: { needs, because } });
  check([
    ['one that nobody has written', (raw) => delete somebody(raw).softSpot, 'own soft spot: is missing'],
    [
      'one that nobody has written for a festival',
      (raw) => delete first(raw.species, (s) => !!s.eventId).softSpot,
      'own soft spot: is missing',
    ],
    ['its own element', wish('cozy'), 'is "cozy", its own element'],
    ['what its element needs anyway', wish('frost'), 'which everybody who is "cozy" needs anyway'],
    ['what makes it grumble', wish('splash'), 'is "splash", and "cozy" grumbles at that'],
    ['an unknown one', wish('fire'), 'unknown element fire'],
    ['one without a reason', wish('shine', ''), 'own soft spot: is empty'],
    ['a reason that leaves no room for the face', wish('shine', 'x'.repeat(61)), 'at most 60 are allowed'],
    [
      'a reason that puts pressure on people',
      wish('shine', 'Last chance to help it!'),
      'own soft spot: uses "Last chance"',
    ],
    [
      'the reason of somebody else',
      (raw) => {
        const [one, two] = family(raw);
        two.softSpot!.because = one.softSpot!.because.toUpperCase();
      },
      'has the same reason as',
    ],
    [
      'the same one twice in a family',
      (raw) => {
        const [one, two] = family(raw);
        two.softSpot!.needs = one.softSpot!.needs;
      },
      'from the same family',
    ],
  ]);
});

describe('the check of festivals and things refuses', () => {
  check([
    [
      'a guest from another festival',
      (raw) => raw.events[0]!.species.push(raw.events[1]!.species[0]!),
      'which does not belong to it',
    ],
    ['a forgotten guest', (raw) => raw.events[0]!.species.pop(), 'forgets its creature'],
    [
      'a festival that leaves no room for the globe',
      (raw) => plant(raw.events[0]!, { spawnShare: 0.9 }),
      'spawnShare must be between',
    ],
    [
      'a family quest that nobody can finish with a full album',
      (raw) =>
        plant(
          first(raw.quests, (q) => q.tier === 'family'),
          { objective: { kind: 'discover', count: 6 } },
        ),
      'asks for "discover", which runs out one day',
    ],
    [
      'a shortcut without a limit',
      (raw) =>
        plant(
          first(raw.items, (i) => i.effect.type === 'gate'),
          { dailyCap: undefined },
        ),
      'replaces walking and therefore needs a dailyCap',
    ],
    [
      'a look for a level that nobody knows',
      (raw) =>
        plant(
          first(raw.cosmetics, (c) => c.source === 'level'),
          { unlockLevel: undefined },
        ),
      'needs an unlockLevel',
    ],
    [
      'real money outside the family store',
      (raw) =>
        plant(
          first(raw.offers, (o) => o.section === 'supplies'),
          { price: { currency: 'real', cents: 199, productId: 'x' } },
        ),
      'real prices belong to the family store',
    ],
    [
      'something for a festival that nobody knows',
      (raw) =>
        plant(
          first(raw.offers, (o) => o.section === 'supplies'),
          { eventId: 'nothing-day' },
        ),
      'is only sold during an unknown festival "nothing-day"',
    ],
    [
      'an id that every table in a program has already',
      (raw) => plant(first(raw.quests), { id: 'constructor' }),
      'quest constructor: is a word that programs use themselves',
    ],
    ['a seed with nothing in it', (raw) => plant(raw.seedPools[0]!, { species: [] }), 'is empty'],
  ]);
});

describe('the check warns about', () => {
  const warnings = (breakIt: Break): string => problemsAfter(breakIt, 'en', 'warning').join('\n');

  it('a creature that becomes something else when it grows', () => {
    const changed: Break = (raw) => {
      const from = first(raw.species, (s) => !!s.glowUp && s.realm === globe(raw).id);
      const to = first(raw.species, (s) => s.id === from.glowUp!.to);
      to.element = first(globe(raw).elements, (e) => e !== from.element);
    };
    expect(warnings(changed)).toContain('changes its element');
  });

  it('a globe with few of a kind', () => {
    const [one, other] = ['shy', 'silly'] as const;
    const noShyOnes: Break = (raw) => {
      for (const s of raw.species) if (s.realm === globe(raw).id && s.mood === one) s.mood = other;
    };
    expect(warnings(noShyOnes)).toContain(`only 0 creatures are "${one}"`);
    const oneElement: Break = (raw) => {
      const [a, b] = globe(raw).elements;
      for (const s of raw.species) if (s.realm === globe(raw).id && s.element === a) s.element = b!;
    };
    expect(warnings(oneElement)).toContain('only 0 creatures are');
  });

  it('a path that is too short', () => {
    expect(warnings((raw) => globe(raw).stages.splice(3, 1))).toContain('has 11 stages instead of 12');
  });
});
