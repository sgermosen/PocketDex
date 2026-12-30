/** Codes and ids in words. What is not known yet must stay readable, because the server may be newer than the console. */
import { rawContent } from '@game/content';
import type { Grant, Objective, OfferDef } from '@game/core';
import { BALANCE } from '@game/core';
import { describe, expect, it } from 'vitest';
import { actionIcon, actionName, describeDetail, targetKind } from '../src/lib/audit.ts';
import { describeGrant, describeGrants, emptyGrant, GRANT_TYPES, grantProblem } from '../src/lib/grants.ts';
import { currencyName, reasonName, ruleName, signalText, spaced } from '../src/lib/ledger.ts';
import { ITEM_KINDS, itemName, speciesName, title } from '../src/lib/names.ts';
import { changeKind, describeObjective, kindName, OBJECTIVE_KINDS } from '../src/lib/objectives.ts';
import { contentsOf, describeLimits } from '../src/lib/offers.ts';

const item = rawContent.items[0]!;
const creature = rawContent.species[0]!;
const cosmetic = rawContent.cosmetics[0]!;
const offer = rawContent.offers[0]!;
const globe = rawContent.realms[0]!;

describe('the ledger', () => {
  it('names what has changed', () => {
    expect(['buttons', 'thread', 'pot'].map(currencyName)).toEqual(['Buttons', 'Thread', 'Dream pot']);
    expect(currencyName('pass')).toBe('Days of the Keeper Pass');
    expect(currencyName(`item:${item.id}`)).toBe(item.name);
    expect(currencyName(`cosmetic:${cosmetic.id}`)).toBe(cosmetic.name);
    expect(currencyName(`creature:${creature.id}`)).toBe(creature.name);
    expect(currencyName(`seed:${creature.id}`)).toBe(`Dream seed: ${creature.name}`);
  });

  it('names why it has changed', () => {
    const quest = rawContent.quests[0]!;
    const festivalQuest = rawContent.events.flatMap((e) => e.quests)[0]!;
    const stage = globe.stages[0]!;
    expect(reasonName('purify')).toBe('Helped a Brumigo');
    expect(reasonName(`shop:${offer.id}`)).toBe(`Bought: ${offer.name}`);
    expect(reasonName('store:4d1f9e02-8d4c-4a5e-9f3a-0b1c2d3e4f50')).toBe('Family store');
    expect(reasonName('refund:4d1f9e02-8d4c-4a5e-9f3a-0b1c2d3e4f50')).toBe('Refund');
    expect(reasonName(`quest:${quest.id}`)).toBe(`Quest: ${quest.title}`);
    expect(reasonName(`quest:${festivalQuest.id}`)).toBe(`Quest: ${festivalQuest.title}`);
    expect(reasonName(`stage:${stage.id}`)).toBe(`Stage: ${stage.title}`);
    expect(reasonName('level:7')).toBe('Keeper level 7');
    expect(reasonName('support:Lost a reward: twice')).toBe('Support: Lost a reward: twice');
  });

  it('keeps codes readable that came later than this console', () => {
    expect(spaced('store-refunds')).toBe('Store refunds');
    expect(reasonName('moonDance')).toBe('MoonDance');
    expect(reasonName('moon-dance:3')).toBe('Moon dance: 3');
    expect(currencyName('item:gone')).toBe('gone');
    expect(ruleName('too-tall')).toBe('Too tall');
  });
});

describe('signals', () => {
  it('say what the server has noted, also when it is only a code or a word', () => {
    expect(signalText({ rule: 'forged', detail: 'sys.grant' })).toBe('Command "sys.grant"');
    expect(signalText({ rule: 'malformed', detail: 'purify.round' })).toBe('Command "purify.round"');
    expect(signalText({ rule: 'daily', detail: 'wells' })).toBe('Too many wells');
    expect(signalText({ rule: 'time', detail: '47 minutes of walking too many' })).toBe(
      '47 minutes of walking too many',
    );
    expect(signalText({ rule: 'integrity', detail: 'no proof' })).toBe('No proof');
    expect(signalText({ rule: 'awake', detail: '2027-03-09' })).toMatch(/^9.Mar.2027$/);
    expect(signalText({ rule: 'phones', detail: '4 families' })).toBe('4 families');
    expect(ruleName('leaving')).toBe('Wants to leave: look before it is done');
  });
});

describe('the audit log', () => {
  it('has words and a picture for every action', () => {
    expect(actionName('player.grant')).toBe('Gave something to a player');
    expect(actionIcon('player.grant')).toBe('gift');
    expect(actionName('player.export')).toBe('Player export');
    expect(actionIcon('player.export')).toBe('dot');
  });

  it('knows what a target is', () => {
    const kinds = [
      'player.view',
      'grant.approve',
      'risk.clear',
      'family.suspend',
      'order.refund',
      'staff.change',
      'live.publish',
      'job.run',
    ];
    expect(kinds.map((action) => targetKind({ action, target: 'x' }))).toEqual([
      'player',
      'player',
      'player',
      'player',
      'order',
      'staff',
      undefined,
      'other',
    ]);
    expect(targetKind({ action: 'login' })).toBeUndefined();
  });

  it('says what exactly has happened', () => {
    const grants: Grant[] = [{ type: 'buttons', amount: 200 }];
    const detail = { grants, reason: 'Lost a reward', status: 'granted' };
    expect(describeDetail({ action: 'player.grant', detail })).toEqual(['200 buttons', '"Lost a reward"']);
    expect(describeDetail({ action: 'player.grant', detail: { status: 'pending' } })).toEqual([
      'Waits for a second person',
    ]);
    expect(
      describeDetail({ action: 'staff.change', detail: { role: 'editor', disabled: true, resetOtp: true } }),
    ).toEqual(['Role: Editor', 'Account switched off', 'Authenticator app unlinked']);
    expect(describeDetail({ action: 'login.failed', detail: { reason: 'code' } })).toEqual(['Wrong one-time code']);
    expect(describeDetail({ action: 'live.publish', detail: { version: 15 } })).toEqual(['Version 15']);
    const pause = { reason: 'Three in turns', why: 'robot', letters: 1 };
    expect(describeDetail({ action: 'family.suspend', detail: pause })).toEqual([
      '"Three in turns"',
      'Reason: Play that no person can do',
      '1 letter',
    ]);
    const danger = { why: 'danger', family: 'f1', letters: 0, loggedOut: true };
    expect(describeDetail({ action: 'player.suspend', detail: danger })).toEqual([
      'Reason: No letter: somebody could be in danger',
      '0 letters',
      'Logged out of all phones, password forgotten',
    ]);
    // a reason that came later than this console
    expect(describeDetail({ action: 'player.suspend', detail: { why: 'moon', letters: 0 } })).toEqual([
      'Reason: moon',
      '0 letters',
    ]);
  });

  it('never hides a detail that it does not know', () => {
    expect(describeDetail({ action: 'x', detail: { depth: 3, list: [1, 2] } })).toEqual(['Depth: 3', 'List: [1,2]']);
    expect(describeDetail({ action: 'x', detail: 'plain text' })).toEqual(['plain text']);
    expect(describeDetail({ action: 'x' })).toEqual([]);
    expect(describeDetail({ action: 'x', detail: null })).toEqual([]);
  });
});

describe('rewards', () => {
  const complete: Grant[] = [
    { type: 'item', id: item.id, qty: 3 },
    { type: 'buttons', amount: 1 },
    { type: 'thread', amount: 1500 },
    { type: 'light', amount: 5 },
    { type: 'xp', amount: 5 },
    { type: 'cosmetic', id: cosmetic.id },
    { type: 'creature', speciesId: creature.id },
    { type: 'meet', speciesId: creature.id },
    { type: 'seed', speciesId: creature.id, meters: 1500 },
    { type: 'pot' },
    { type: 'pass', days: 30 },
  ];

  it('are all described, and each kind can be chosen in the form', () => {
    expect(GRANT_TYPES.map((g) => g.value).sort()).toEqual(complete.map((g) => g.type).sort());
    for (const grant of complete) {
      expect(describeGrant(grant)).toMatch(/\S/);
      expect(describeGrant(grant)).not.toMatch(/undefined|NaN/);
      expect(grantProblem(grant)).toBeUndefined();
    }
    expect(describeGrant(complete[0]!)).toBe(`3\u00a0×\u00a0${item.plural}`);
    expect(describeGrants(complete.slice(1, 3))).toBe('1 button, 1,500 thread');
  });

  it('that name a thing start without one, so that nothing is given by accident', () => {
    for (const { value } of GRANT_TYPES) {
      const grant = emptyGrant(value);
      expect(grant.type).toBe(value);
      const needsName = 'id' in grant || 'speciesId' in grant;
      expect(grantProblem(grant) !== undefined).toBe(needsName);
    }
  });

  it('are whole numbers above zero and below the limit of the game', () => {
    const { grantMax } = BALANCE.limits;
    const buttons = (amount: number): string | undefined => grantProblem({ type: 'buttons', amount });
    expect([1, grantMax].map(buttons)).toEqual([undefined, undefined]);
    for (const amount of [0, -5, 1.5, Number.NaN]) expect(buttons(amount)).toBe('Enter a whole number above zero.');
    expect(buttons(grantMax + 1)).toMatch(/^At most/);
    expect(grantProblem({ type: 'item', id: 'gone', qty: 1 })).toBe('Choose an item.');
    expect(grantProblem({ type: 'item', id: item.id, qty: 0 })).toBe('Enter a whole number above zero.');
    expect(grantProblem({ type: 'meet', speciesId: 'gone' })).toBe('Choose a creature.');
    expect(grantProblem({ type: 'cosmetic', id: '' })).toBe('Choose an outfit or look.');
  });
});

describe('goals', () => {
  it('of every quest and stage in the game can be read', () => {
    const goals: Objective[] = [
      ...rawContent.quests.map((q) => q.objective),
      ...rawContent.events.flatMap((e) => e.quests.map((q) => q.objective)),
      ...rawContent.realms.flatMap((r) => r.stages.flatMap((s) => [...s.goals, ...(s.bonus ?? [])])),
    ];
    for (const goal of goals) expect(describeObjective(goal)).toMatch(/^[A-Z][a-z]+ [^{}]+$/);
    expect(goals.map(describeObjective).join()).not.toMatch(/undefined|NaN|\[object/);
  });

  it('say all their conditions', () => {
    const goal: Objective = { kind: 'purify', count: 2, mood: 'grumpy', element: creature.element, realm: globe.id };
    expect(describeObjective(goal)).toBe(`Help 2 grumpy ${creature.element} Brumigos in ${globe.name}`);
    expect(describeObjective({ kind: 'purify', count: 1, speciesId: creature.id })).toBe(`Help ${creature.name}`);
    expect(describeObjective({ kind: 'walk', meters: 1200 })).toBe('Walk 1.2 km');
    // the words of the game (packages/i18n), so that people talk about the same thing
    expect(describeObjective({ kind: 'levelup', count: 3 })).toBe('Let Brumigos grow 3 levels');
  });

  it('keep their number when the kind changes, where that makes sense', () => {
    expect(changeKind({ kind: 'purify', count: 4 }, 'feed')).toEqual({ kind: 'feed', count: 4 });
    expect(changeKind({ kind: 'walk', meters: 900 }, 'feed')).toEqual({ kind: 'feed', count: 1 });
    expect(changeKind({ kind: 'feed', count: 4 }, 'walk')).toEqual({ kind: 'walk', meters: 800 });
    for (const { value } of OBJECTIVE_KINDS) expect(kindName(value)).not.toBe(title(value));
  });
});

describe('offers', () => {
  const plain: OfferDef = {
    id: 'x',
    section: 'supplies',
    name: 'X',
    description: '',
    icon: 'x',
    price: { currency: 'buttons', amount: 1 },
    grants: [],
  };

  it('say how often and when they can be bought', () => {
    expect(describeLimits(plain)).toBe('');
    expect(describeLimits({ ...plain, lifetimeCap: 1, minLevel: 4 })).toBe('once, from level 4');
    expect(describeLimits({ ...plain, dailyCap: 2, lifetimeCap: 5 })).toBe('2 a day, 5 times in all');
    const festival = rawContent.events[0]!;
    expect(describeLimits({ ...plain, eventId: festival.id })).toBe(`during ${festival.name}`);
  });

  it('do not say the same thing twice', () => {
    const grants: Grant[] = [{ type: 'cosmetic', id: cosmetic.id }];
    expect(contentsOf({ ...plain, name: cosmetic.name, grants })).toBeUndefined();
    expect(contentsOf({ ...plain, name: 'Surprise', grants })).toBe(cosmetic.name);
  });
});

describe('names', () => {
  it('stay visible as ids when the game does not have them any more', () => {
    expect(speciesName('gone')).toBe('gone');
    expect(itemName('gone', 3)).toBe('gone');
    expect([itemName(item.id), itemName(item.id, 2)]).toEqual([item.name, item.plural]);
  });

  it('exist for every kind of item', () => {
    for (const { kind } of rawContent.items) expect(ITEM_KINDS[kind]).toBeTruthy();
  });
});
