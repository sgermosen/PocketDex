import { contentWith } from '@game/content';
import type { GameContent, Grant, Objective } from '@game/core';
import { BALANCE, DEFAULT_LIVE, targetOf } from '@game/core';
import { createTranslator, languageOf } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { pictureOf, progressOf, rewardOf, sentenceOf } from '../../src/ui/game/goal.ts';
import { isIconName } from '../../src/ui/icons/names.ts';

const LANGUAGES = ['en', 'es', 'es-MX'] as const;
const contentIn = Object.fromEntries(LANGUAGES.map((id) => [id, contentWith(DEFAULT_LIVE, languageOf(id))])) as Record<
  string,
  GameContent
>;
const content = contentIn['en']!;
const en = createTranslator('en');
const es = createTranslator('es');

const stages = content.realms.flatMap((realm) => realm.stages);
const quests = [...content.quests, ...content.events.flatMap((event) => event.quests)];
const goals: Objective[] = [
  ...stages.flatMap((stage) => [...stage.goals, ...(stage.bonus ?? [])]),
  ...quests.map((quest) => quest.objective),
];
const rewards: Grant[] = [
  ...stages.flatMap((stage) => [...stage.rewards, ...(stage.bonusRewards ?? [])]),
  ...quests.flatMap((quest) => quest.rewards),
  ...content.offers.flatMap((offer) => offer.grants),
];

/** Reads well: no gap, no key, no brace, no double space. */
function expectWords(text: string): void {
  expect(text.trim()).toBe(text);
  expect(text).not.toBe('');
  expect(text).not.toMatch(/[{}]|\s{2}|undefined|NaN|common\./);
}

describe('goals as pictures', () => {
  it('has a picture and a sentence for every goal of the game, in every language', () => {
    for (const language of LANGUAGES) {
      const t = createTranslator(language);
      for (const goal of goals) {
        const picture = pictureOf(goal, contentIn[language]!);
        expect(isIconName(picture.icon), picture.icon).toBe(true);
        if (picture.about) expect(isIconName(picture.about), picture.about).toBe(true);
        expect(picture.need).toBe(targetOf(goal));
        expectWords(sentenceOf(goal, contentIn[language]!, t));
      }
    }
  });

  it('knows a sentence for every kind of goal, once and more than once', () => {
    const kinds: Objective[] = [1, 3].flatMap((count) =>
      (
        [
          'purify',
          'discover',
          'softspot',
          'ribbon',
          'feeling',
          'well',
          'feed',
          'hearts',
          'levelup',
          'glowup',
          'hatch',
          'match',
          'together',
        ] as const
      ).map((kind): Objective => ({ kind, count })),
    );
    for (const t of [en, es])
      for (const goal of kinds) {
        const text = sentenceOf(goal, content, t);
        expectWords(text);
        expect(text).toContain(String(targetOf(goal)));
      }
  });

  it('goals that look the same to the eye never ask for different things', () => {
    const told = new Map<string, string>();
    for (const goal of goals) {
      const { icon, about, speciesId, need } = pictureOf(goal, content);
      const picture = [icon, about, speciesId, need].join(' ');
      const words = sentenceOf(goal, content, en);
      expect(told.get(picture) ?? words, picture).toBe(words);
      told.set(picture, words);
    }
  });

  it('names one certain Brumigo and shows its face', () => {
    const goal: Objective = { kind: 'purify', count: 1, speciesId: 'quiltimoth' };
    expect(pictureOf(goal, content)).toMatchObject({ icon: 'stage-purify', speciesId: 'quiltimoth' });
    expect(sentenceOf(goal, content, en)).toBe('Help Quiltimoth');
    expect(sentenceOf({ ...goal, count: 2 }, content, en)).toBe('Help Quiltimoth 2 times');
  });

  it('the most telling wish comes first when a goal has several', () => {
    const all: Objective = {
      kind: 'purify',
      count: 2,
      speciesId: 'nobody-knows-it',
      eventId: 'moon-journey',
      element: 'sweet',
      mood: 'shy',
      rarity: 'rare',
      ring: 2,
    };
    const order = [
      ['Help 2 festival Brumigos', 'rocket'],
      ['Help 2 Sweet Brumigos', 'badge-sweet'],
      ['Help 2 shy Brumigos', 'mood-shy'],
      ['Help 2 rare Brumigos, or rarer ones', 'button-rare'],
      ['Help 2 Brumigos near the edge of the globe', 'globe'],
    ];
    const without = ['eventId', 'element', 'mood', 'rarity'] as const;
    order.forEach(([sentence, about], i) => {
      const goal = Object.fromEntries(
        Object.entries(all).filter(([key]) => !(without.slice(0, i) as string[]).includes(key)),
      ) as Objective;
      expect(sentenceOf(goal, content, en)).toBe(sentence);
      expect(pictureOf(goal, content).about).toBe(about);
    });
  });

  it('the porch is where everybody starts: it is not worth a word', () => {
    const goal: Objective = { kind: 'purify', count: 3, ring: 0 };
    expect(sentenceOf(goal, content, en)).toBe('Help 3 Brumigos');
    expect(pictureOf(goal, content).about).toBeUndefined();
    expect(sentenceOf({ ...goal, ring: 1 }, content, en)).toBe('Help 3 Brumigos away from home');
  });

  it('shapes and feelings are part of the sentence', () => {
    expect(sentenceOf({ kind: 'ribbon', count: 2, seal: 'heart' }, content, en)).toBe('Draw 2 heart ribbons');
    expect(sentenceOf({ kind: 'ribbon', count: 1, seal: 'heart' }, content, es)).toBe(
      'Dibuja 1 lazo en forma de corazón',
    );
    expect(sentenceOf({ kind: 'feeling', count: 1, mood: 'sleepy' }, content, es)).toContain('Con sueño');
    expect(pictureOf({ kind: 'ribbon', count: 2, seal: 'heart' }, content).icon).toBe('ribbon-heart');
    expect(pictureOf({ kind: 'levelup', count: 1 }, content)).toMatchObject({ icon: 'brumigo', about: 'thread' });
    expect(pictureOf({ kind: 'feeling', count: 2, mood: 'shy' }, content).icon).toBe('mood-shy');
  });

  it('a quest calls an element by the same name as a stage does', () => {
    for (const language of LANGUAGES) {
      const { quests: board, events } = contentIn[language]!;
      const t = createTranslator(language);
      for (const { id, text, objective } of [...board, ...events.flatMap((event) => event.quests)])
        if (objective.kind === 'purify' && objective.element)
          expect(text, id).toContain(t(`common.element.${objective.element}`));
    }
  });

  it('Spanish bends feelings and rarities with their number', () => {
    const shy: Objective = { kind: 'purify', count: 1, mood: 'shy' };
    expect(sentenceOf(shy, content, es)).toBe('Ayuda a 1 Brumigo tímido');
    expect(sentenceOf({ ...shy, count: 2 }, content, es)).toBe('Ayuda a 2 Brumigos tímidos');
  });

  it('knows where to go', () => {
    const place = (goal: Objective) => pictureOf(goal, content).place;
    expect(place({ kind: 'walk', meters: 500 })).toBe('globe');
    expect(place({ kind: 'together', count: 1 })).toBe('globe');
    expect(place({ kind: 'feed', count: 1 })).toBe('garden');
    expect(place({ kind: 'hatch', count: 1 })).toBe('garden');
    expect(place({ kind: 'match', count: 1 })).toBe('match');
  });

  it('a creature that this phone does not know yet is no reason to stumble', () => {
    const goal: Objective = { kind: 'purify', count: 1, speciesId: 'from-the-future' };
    expect(pictureOf(goal, content)).toEqual({ icon: 'stage-purify', need: 1, metres: false, place: 'globe' });
    expect(sentenceOf(goal, content, en)).toBe('Help 1 Brumigo');
    expect(pictureOf({ kind: 'purify', count: 1, eventId: 'from-the-future' }, content).about).toBe('spark');
  });

  it('a kind of goal that this phone does not know yet is a small light: a newer server sends the festivals', () => {
    const picture = (goal: object) => pictureOf(goal as Objective, content);
    expect(picture({ kind: 'juggle', count: 3 })).toEqual({ icon: 'spark', need: 3, metres: false, place: 'globe' });
    expect(picture({ kind: 'feeling', count: 1, mood: 'from-the-future' }).icon).toBe('spark');
    expect(picture({ kind: 'purify', count: 1, element: 'from-the-future' }).about).toBe('spark');
  });
});

describe('the progress of a goal', () => {
  const three: Objective = { kind: 'purify', count: 3 };

  it('counts what is done and stops at the goal', () => {
    expect(progressOf(three, 0, en)).toEqual({ met: false, share: 0, done: 0, text: '0 of 3' });
    expect(progressOf(three, 2, es)).toMatchObject({ met: false, done: 2, text: '2 de 3' });
    expect(progressOf(three, 5, en)).toEqual({ met: true, share: 1, done: 3, text: '3 of 3' });
  });

  it('an open walk never reads like a finished one', () => {
    for (const t of [en, es, createTranslator('es-MX')])
      for (let meters = BALANCE.quests.walkStepM; meters <= 8000; meters += BALANCE.quests.walkStepM)
        for (const missing of [0.4, 4, 26, 49]) {
          const { met, share, text } = progressOf({ kind: 'walk', meters }, meters - missing, t);
          const goal = t.distance(meters);
          expect(met).toBe(false);
          expect(share).toBeLessThan(1);
          expect(text).not.toBe(t('common.progress', { have: goal, need: goal }));
        }
  });

  it('writes metres without decimals', () => {
    const walk: Objective = { kind: 'walk', meters: 800 };
    expect(progressOf(walk, 456.78, en).text.replaceAll('\u00a0', ' ')).toBe('450 m of 800 m');
    expect(progressOf(walk, 812.3, en).text.replaceAll('\u00a0', ' ')).toBe('800 m of 800 m');
    expect(progressOf({ kind: 'walk', meters: 2200 }, 1290, es).text.replaceAll('\u00a0', ' ')).toBe(
      '1,2 km de 2,2 km',
    );
  });
});

describe('rewards as pictures', () => {
  it('has a picture and a name for every reward of the game, in every language', () => {
    for (const language of LANGUAGES) {
      const t = createTranslator(language);
      for (const grant of rewards) {
        const { icon, label, amount } = rewardOf(grant, contentIn[language]!, t);
        expect(isIconName(icon), icon).toBe(true);
        expect(amount).toBeGreaterThan(0);
        expectWords(label);
      }
    }
  });

  it('several of one thing have its plural', () => {
    expect(rewardOf({ type: 'item', id: 'marshmallow', qty: 1 }, content, en)).toEqual({
      icon: 'marshmallow',
      amount: 1,
      label: 'Marshmallow',
    });
    expect(rewardOf({ type: 'item', id: 'marshmallow', qty: 3 }, content, en).label).toBe('3 Marshmallows');
    expect(rewardOf({ type: 'buttons', amount: 40 }, content, en)).toEqual({
      icon: 'buttons',
      amount: 40,
      label: '40 buttons',
    });
  });

  it('somebody whom nobody has met stays a surprise', () => {
    const meet: Grant = { type: 'meet', speciesId: 'mossquire' };
    expect(rewardOf(meet, content, en)).toMatchObject({
      speciesId: 'mossquire',
      label: 'Mossquire is waiting for you',
    });
    expect(rewardOf(meet, content, en, () => false)).toMatchObject({
      speciesId: 'mossquire',
      label: 'Somebody is waiting for you',
    });
  });

  it('things that this phone does not know yet are a present', () => {
    expect(rewardOf({ type: 'item', id: 'from-the-future', qty: 1 }, content, en)).toMatchObject({
      icon: 'gift',
      label: 'A present',
    });
    expect(rewardOf({ type: 'cosmetic', id: 'from-the-future' }, content, en)).toMatchObject({ icon: 'gift' });
    const meet = rewardOf({ type: 'meet', speciesId: 'from-the-future' }, content, en);
    expect(meet.speciesId).toBeUndefined();
    expectWords(meet.label);
    const stardust = { type: 'stardust', amount: 5 } as unknown as Grant;
    expect(rewardOf(stardust, content, en)).toEqual({ icon: 'gift', amount: 1, label: 'A present' });
  });
});
