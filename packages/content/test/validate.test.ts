import type { ItemEffect, RawContent } from '@game/core';
import { ELEMENTS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { rawContent, rawContentIn, translations, validateContent } from '../src/index.ts';
import { first, problemsAfter } from './support/break.ts';

describe('the shipped content', () => {
  it.each(['en', ...Object.keys(translations)])('has no errors and no forbidden words in %s', (language) => {
    expect(validateContent(rawContentIn(language), language).filter((p) => p.level === 'error')).toEqual([]);
  });
});

describe('soft spots of their own', () => {
  it('a later form is met in another way than the form before it', () => {
    const same = rawContent.species.filter(({ glowUp, mood, seal }) => {
      const later = rawContent.species.find(({ id }) => id === glowUp?.to);
      return later?.mood === mood && later.seal === seal;
    });
    expect(same.map(({ id }) => id)).toEqual([]);
  });

  it.each(rawContent.realms.map(({ id }) => id))(
    'in %s every charm is what somebody needs, and none is for everybody',
    (id) => {
      const needs = rawContent.species.filter(({ realm }) => realm === id).map(({ softSpot }) => softSpot?.needs);
      for (const charm of ELEMENTS) {
        const times = needs.filter((one) => one === charm).length;
        expect(times, charm).toBeGreaterThan(0);
        expect(times, charm).toBeLessThan(6);
      }
    },
  );
});

describe('every text of the content', () => {
  /** One text of every kind, "species.*.name" for example, and how to write something else there. The other strings are ids. */
  const pens = (part: object, way = ''): Array<[kind: string, write: (text: string) => void]> =>
    Object.entries(part).flatMap(([key, inner]) => {
      const kind = `${way}${Array.isArray(part) ? '*' : key}`;
      if (typeof inner === 'string')
        return /\s|^\p{Lu}\p{Ll}/u.test(inner) ? [[kind, (text) => Object.assign(part, { [key]: text })]] : [];
      return inner && typeof inner === 'object' ? pens(inner, `${kind}.`) : [];
    });

  it('is compared with the list of forbidden words, also one of a new kind', () => {
    const kinds = [...new Map(pens(rawContent)).keys()];
    expect(kinds).toEqual(expect.arrayContaining(['species.*.name', 'realms.*.stages.*.title', 'items.*.plural']));
    // every kind gets a number of its own, so one look at all of them tells which one was not read
    const problems = problemsAfter((raw) => {
      const write = new Map(pens(raw));
      for (const [number, kind] of kinds.entries()) write.get(kind)!(`It ends in ${number} days.`);
    });
    const isRead = (number: number) => problems.some((problem) => problem.includes(`"ends in ${number} days"`));
    expect(kinds.filter((_, number) => !isRead(number))).toEqual([]);
  });
});

describe('the check warns about', () => {
  it('two creatures that say the same thing', () => {
    const raw = JSON.parse(JSON.stringify(rawContent)) as RawContent;
    expect(validateContent(raw)).toEqual([]);
    const [one, two] = raw.species as [RawContent['species'][number], RawContent['species'][number]];
    two.askTogether = one.askTogether.toUpperCase();
    two.trick.name = `${one.trick.name} `;
    expect(validateContent(raw).map((p) => `${p.level} ${p.where}`)).toEqual([
      `warning creature ${two.id} askTogether`,
      `warning creature ${two.id} trick`,
    ]);
  });

  it('a language without a list of forbidden words, and compares with the English one', () => {
    const catches = (raw: RawContent) => Object.assign(firstOf(raw), { mischief: 'You must catch it.' });
    expect(problemsAfter(() => undefined, 'xx', 'warning')).toEqual([
      'language xx: has no list of forbidden words, so its texts were compared with the English one',
    ]);
    expect(problemsAfter(catches, 'xx')).toEqual(problemsAfter(catches));
  });
});

type Mistake = [name: string, breakIt: (raw: RawContent) => unknown, message: string];
const firstOf = (raw: RawContent) => raw.species[0]!;
const finale = (raw: RawContent) => raw.events[0]!.quests.at(-1)!;
const realPrice = (raw: RawContent) => first(raw.offers, (o) => o.price.currency === 'real');

describe('the check refuses', () => {
  const mistakes: Mistake[] = [
    [
      'words of hunting games',
      (raw) => Object.assign(firstOf(raw), { mischief: 'You must catch it.' }),
      'forbidden words',
    ],
    [
      'pressure in a festival',
      (raw) => Object.assign(raw.events[0]!, { tagline: 'Last chance to see it!' }),
      'uses "Last chance", which is on the list of forbidden words: it puts pressure on people',
    ],
    [
      'an item that makes people feel guilty',
      (raw) => Object.assign(raw.items[0]!, { description: 'It is sad because you were away.' }),
      'uses "sad because you were away", which is on the list of forbidden words: it makes people feel guilty',
    ],
    [
      'names like in another franchise',
      (raw) => Object.assign(firstOf(raw), { name: 'Blanketmon' }),
      'sounds like another franchise',
    ],
    [
      'a name in which one hears a rude word',
      (raw) => Object.assign(firstOf(raw), { name: 'Spazzle' }),
      'lets people hear "Spaz", and that is a rude word in some countries',
    ],
    [
      'a globe with such a name',
      (raw) => Object.assign(raw.realms[0]!, { name: 'Spazzle Valley' }),
      'globe cozy-hollow name: lets people hear "Spaz"',
    ],
    [
      'a festival with such a name',
      (raw) => Object.assign(raw.events[0]!, { name: 'Spazzle Week' }),
      'name: lets people hear "Spaz"',
    ],
    [
      'two creatures with one name',
      (raw) => Object.assign(raw.species[1]!, { name: firstOf(raw).name.toUpperCase() }),
      'is already used by',
    ],
    [
      'a text that does not fit on the page',
      (raw) => Object.assign(firstOf(raw), { moment: 'x'.repeat(200) }),
      'at most 130 are allowed',
    ],
    [
      'a conversation starter that is no question',
      (raw) => Object.assign(firstOf(raw), { askTogether: 'Talk.' }),
      'must be a question',
    ],
    [
      'a stage present that no stage gives',
      (raw) => {
        const look = first(raw.cosmetics, (c) => c.source === 'stage');
        for (const stage of raw.realms.flatMap((r) => r.stages))
          for (const list of [stage.rewards, stage.bonusRewards ?? []])
            list.splice(0, list.length, ...list.filter((g) => g.type !== 'cosmetic' || g.id !== look.id));
      },
      'is a stage present but no stage gives it',
    ],
    [
      'a festival present that no quest gives',
      (raw) => {
        for (const quest of raw.events.flatMap((e) => e.quests))
          quest.rewards = quest.rewards.filter((g) => g.type !== 'cosmetic');
      },
      'is a festival present but no festival quest gives it',
    ],
    [
      'a question about secrets',
      (raw) => Object.assign(firstOf(raw), { askTogether: 'Which secret will you tell only me?' }),
      'speaks about secrets',
    ],
    [
      'a favourite treat that is no treat',
      (raw) => Object.assign(firstOf(raw), { treat: 'wind-chime' }),
      'is not a treat',
    ],
    [
      'a Glow-Up into somebody else',
      (raw) => Object.assign(first(raw.species, (s) => !!s.glowUp).glowUp!, { to: raw.species.at(-1)!.id }),
      'not the next form of the same family',
    ],
    ['a globe without its forty creatures', (raw) => raw.species.shift(), 'creatures instead of 40'],
    [
      'a promised creature that nobody made',
      (raw) => Object.assign(finale(raw), { rewards: [{ type: 'meet', speciesId: 'nobody' }] }),
      'unknown creature',
    ],
    [
      'a festival that never leads to its legend',
      (raw) => Object.assign(finale(raw), { rewards: [{ type: 'buttons', amount: 5 }] }),
      'must lead to the festival legend',
    ],
    [
      'a walking goal that is the same for every age',
      (raw) =>
        Object.assign(
          first(raw.quests, (q) => q.objective.kind === 'walk' && q.tier === 'walk'),
          { text: 'Walk 800 metres.' },
        ),
      'names a distance',
    ],
  ];
  it.each(mistakes)('%s', (_, breakIt, message) => {
    expect(problemsAfter(breakIt).join('\n')).toContain(message);
  });
});

describe('the shop stays kind', () => {
  const mistakes: Mistake[] = [
    [
      'progress is never sold',
      (raw) => Object.assign(realPrice(raw), { grants: [{ type: 'buttons', amount: 500 }] }),
      'sells progress for money',
    ],
    [
      'nothing in the family store runs out',
      (raw) => Object.assign(realPrice(raw), { eventId: raw.events[0]!.id }),
      'ends with a festival',
    ],
    [
      'random content is never sold',
      (raw) =>
        Object.assign(realPrice(raw), {
          grants: [{ type: 'item', id: first(raw.items, (i) => i.kind === 'seed').id, qty: 1 }],
        }),
      'random content is never sold',
    ],
    [
      'help that replaces walking has a daily limit',
      (raw) =>
        Object.assign(
          first(raw.offers, (o) => !!o.shortcut),
          { dailyCap: undefined },
        ),
      'needs a dailyCap',
    ],
    [
      'and says what it is',
      (raw) =>
        Object.assign(
          first(raw.offers, (o) => !!o.shortcut && o.price.currency === 'real'),
          { shortcut: false },
        ),
      'must be marked as shortcut',
    ],
    [
      'a key is a gift: it opens a gate on a dry day as well',
      (raw) =>
        first(raw.offers, (o) => !!o.shortcut).grants.push({
          type: 'item',
          id: first(raw.items, (i) => i.kind === 'gate').id,
          qty: 2,
        }),
      'money never replaces a walk',
    ],
    [
      'nothing in the wardrobe is a dead end',
      (raw) => Object.assign(raw, { offers: raw.offers.filter((o) => !o.grants.some((g) => g.type === 'cosmetic')) }),
      'no offer contains it',
    ],
  ];
  it.each(mistakes)('%s', (_, breakIt, message) => {
    expect(problemsAfter(breakIt).join('\n')).toContain(message);
  });

  it('and asks what a thing does, not what it calls itself', () => {
    const soldAsATreat = (effect: ItemEffect['type']) =>
      problemsAfter((raw) => {
        const thing = first(raw.items, (i) => i.effect.type === effect);
        thing.kind = 'treat';
        Object.assign(realPrice(raw), { grants: [{ type: 'item', id: thing.id, qty: 1 }] });
      }).join('\n');
    expect(soldAsATreat('seed')).toContain('random content is never sold');
    expect(soldAsATreat('ride')).toContain('must be marked as shortcut');
    expect(soldAsATreat('gate')).toContain('money never replaces a walk');
  });
});

describe('the joke about the moon', () => {
  it('may name a distance that nobody has to walk', () => {
    const problems = problemsAfter((raw) => {
      first(raw.quests, (q) => q.objective.kind === 'walk' && q.tier === 'walk').text =
        'The moon is only 384,400 kilometres away.';
    });
    expect(problems).toEqual([]);
  });
});
