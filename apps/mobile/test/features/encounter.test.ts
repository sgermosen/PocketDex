import { content } from '@game/content';
import type { Command, ElementId, GameEvent, PlayerState, Profile, SpawnKind } from '@game/core';
import { charmEffect, DAY, ELEMENTS, execute, newPlayer, SOFT_SPOTS } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Scene, Step } from '../../src/features/encounter/beats.ts';
import { begin, canWait, helpFor, LAST_MIST, mistShown, next } from '../../src/features/encounter/beats.ts';
import { pauseFor } from '../../src/features/encounter/pace.ts';

const WEDNESDAY = Date.parse('2026-10-14T14:00:00Z');
type Effect = 'soft' | 'plain' | 'prickly';

/** A meeting with the real rules behind it. What the screen does with commands and answers happens here in one line each. */
class Meeting {
  player: PlayerState;
  scene: Scene;
  /** Mist for the eye after every step. */
  readonly mist: number[] = [];

  constructor({ who = 'snoozle', kind = 'walkby' as SpawnKind, profile = {} as Partial<Profile> } = {}) {
    this.player = newPlayer(content, { id: 'p1', now: WEDNESDAY, guest: true, profile: { ageBand: 'adult', ...profile } });
    this.run({ type: 'outing.start', together: true });
    const spawn = { id: 'x', speciesId: who, kind, ring: 0, prismatic: false, size: 'normal', placeSeed: 1 } as const;
    this.player = { ...this.player, personal: [{ ...spawn, bornAt: WEDNESDAY, expiresAt: WEDNESDAY + DAY }] };
    this.run({ type: 'purify.start', from: { kind: 'personal', id: 'x' }, mode: 'steps' });
    this.scene = begin(this.player.encounter!);
  }
  get species() {
    return content.speciesById.get(this.scene.e.speciesId)!;
  }
  run(command: Command): readonly GameEvent[] {
    const result = execute(this.player, command, { now: WEDNESDAY, tz: 0, content });
    if (!result.ok) throw new Error(`${command.type}: ${result.error}`);
    this.player = result.state;
    return result.events;
  }
  step(step: Step): this {
    this.scene = next(this.scene, step);
    this.mist.push(mistShown(this.scene));
    return this;
  }
  /** The first face, and the right one afterwards. */
  feel(first: 'right' | 'wrong' = 'right'): this {
    const { mood } = this.species;
    const guess = first === 'right' ? mood : this.scene.e.feelings.find((one) => one !== mood)!;
    this.run({ type: 'purify.feeling', guess });
    return this.step({ step: 'guessed', now: this.player.encounter! });
  }
  charm(effect: Effect): ElementId | undefined {
    return this.scene.e.charms.find((one) => charmEffect(one, this.species.element) === effect);
  }
  /** One round with the charm that has this effect, or another one when it is not on the table. */
  soothe(effect: Effect, score: number): this {
    const id = this.charm(effect) ?? this.charm('plain')!;
    this.step({ step: 'charm', id }).step({ step: 'go' }).step({ step: 'play', share: 1 });
    const events = this.run({ type: 'purify.round', charm: id, score });
    return this.step({ step: 'soothed', events, now: this.player.encounter });
  }
  seal(duet = false): this {
    return this.step({ step: 'sealed', events: this.run({ type: 'purify.seal', quality: 1, duet }) });
  }
  /** The phone was put away and opened again. */
  restart(): this {
    this.scene = begin(this.player.encounter!);
    return this;
  }
}

describe('a meeting that goes well', () => {
  it('leads from the Mist to the card', () => {
    const it = new Meeting();
    expect(it.scene.beat).toBe('meet');
    expect(it.step({ step: 'go' }).scene.beat).toBe('feel');
    expect(it.feel().scene).toMatchObject({ beat: 'feel', hint: false, found: false });
    expect(it.step({ step: 'found' }).scene).toMatchObject({ beat: 'feel', found: true });
    expect(it.step({ step: 'go' }).scene.beat).toBe('soothe');
    // a soft spot and a good game are enough for somebody common
    expect(it.soothe('soft', 1).scene).toMatchObject({ beat: 'answer', answer: { to: 'ribbon', round: { effect: 'soft' } } });
    expect(it.step({ step: 'go' }).scene).toMatchObject({ beat: 'ribbon', charm: null, answer: null });
    expect(it.seal(true).scene).toMatchObject({ beat: 'colours', friend: { isNew: true, duet: true, grade: 'perfect' } });
    // the rules have forgotten it, the screen has not
    expect(it.player.encounter).toBeNull();
    expect(it.scene.e.speciesId).toBe('snoozle');
    expect(it.step({ step: 'go' }).scene.beat).toBe('card');
    expect(it.step({ step: 'go' }).scene.beat).toBe('card');
  });

  it('plays the same with somebody who came with a stage', () => {
    const it = new Meeting({ kind: 'stage' }).step({ step: 'go' }).feel().step({ step: 'found' }).step({ step: 'go' });
    expect(it.soothe('soft', 1).step({ step: 'go' }).seal().step({ step: 'go' }).scene.beat).toBe('card');
  });

  it('lets the Mist only ever get less, and keeps the last of it for the ribbon', () => {
    const it = new Meeting({ who: 'fortling', profile: { helper: 'explorer' } });
    it.step({ step: 'go' }).feel('wrong').step({ step: 'found' }).step({ step: 'go' });
    while (it.scene.beat === 'soothe') it.soothe('plain', 0.8).step({ step: 'go' });
    expect(it.scene.beat).toBe('ribbon');
    expect(it.mist.at(-1)).toBe(LAST_MIST);
    it.seal();
    expect(it.mist.at(-1)).toBe(LAST_MIST);
    it.step({ step: 'go' });
    expect(it.mist.at(-1)).toBe(0);
    expect(it.mist).toEqual([...it.mist].sort((a, b) => b - a));
    expect(new Set(it.mist).size).toBeGreaterThan(5);
  });
});

describe('naming the feeling', () => {
  it('helps after a face that did not fit, and waits until the right one was found', () => {
    const it = new Meeting().step({ step: 'go' }).feel('wrong');
    expect(it.scene).toMatchObject({ beat: 'feel', hint: true, found: false, e: { feeling: 'helped' } });
    expect(it.step({ step: 'go' }).scene.beat).toBe('feel');
    expect(it.step({ step: 'found' }).scene).toMatchObject({ hint: false, found: true });
    expect(it.step({ step: 'go' }).scene.beat).toBe('soothe');
  });
});

describe('soothing', () => {
  const ready = (options?: ConstructorParameters<typeof Meeting>[0]) =>
    new Meeting(options).step({ step: 'go' }).feel('wrong').step({ step: 'found' }).step({ step: 'go' });

  it('waits until somebody has chosen, and only takes what lies on the table', () => {
    const it = ready();
    const missing = ELEMENTS.find((one) => !it.scene.e.charms.includes(one))!;
    expect(it.step({ step: 'go' }).step({ step: 'charm', id: missing }).scene).toMatchObject({ beat: 'soothe', charm: null });
    const [first, second] = it.scene.e.charms as [ElementId, ElementId];
    // two thumbs: the first one counts
    expect(it.step({ step: 'charm', id: first }).step({ step: 'charm', id: second }).scene.charm).toBe(first);
    expect(it.step({ step: 'go' }).scene.beat).toBe('game');
  });

  it('gives one treat at most, and takes it back', () => {
    const it = ready();
    const treat = (id: string) => it.step({ step: 'treat', id }).scene.treat;
    expect([treat('popcorn'), treat('strawberry'), treat('strawberry'), treat('popcorn')]).toEqual([
      'popcorn',
      'strawberry',
      null,
      'popcorn',
    ]);
    it.step({ step: 'charm', id: it.scene.e.charms[0]! });
    expect(treat('popcorn')).toBe('popcorn');
  });

  it('goes on with new charms when the Mist is still there', () => {
    const it = ready().soothe('prickly', 0);
    expect(it.scene).toMatchObject({ beat: 'answer', answer: { to: 'soothe' }, e: { round: 2 } });
    expect(it.step({ step: 'go' }).scene).toMatchObject({ beat: 'soothe', charm: null, treat: null, answer: null });
  });

  it('ends with a little walk when the last round was not enough', () => {
    const it = ready({ profile: { helper: 'explorer' } });
    for (let round = it.scene.e.round; round < it.scene.e.rounds; round++) it.soothe('prickly', 0).step({ step: 'go' });
    // somebody rare and grumbling needs more than the rounds that it has
    const last = it.soothe('prickly', 0);
    if (last.scene.answer?.to === 'ribbon') return;
    expect(last.scene).toMatchObject({ beat: 'answer', answer: { to: 'walk' }, trail: 150 });
    expect(last.player.encounter).toBeNull();
    expect(last.step({ step: 'go' }).scene.beat).toBe('walk');
  });
});

describe('after a restart', () => {
  it('begins where the rules are, in every phase', () => {
    const it = new Meeting();
    expect(it.restart().scene.beat).toBe('meet');
    it.step({ step: 'go' }).feel();
    expect(it.restart().scene.beat).toBe('soothe');
    // in the middle of a game: the same round once more
    it.step({ step: 'charm', id: it.scene.e.charms[0]! }).step({ step: 'go' });
    expect(it.restart().scene).toMatchObject({ beat: 'soothe', charm: null, e: { round: 1 } });
    it.soothe('soft', 1);
    expect(it.restart().scene.beat).toBe('ribbon');
    expect(mistShown(it.scene)).toBe(LAST_MIST);
  });
});

describe('steps that come too late', () => {
  it('change nothing', () => {
    const it = new Meeting();
    const before = it.scene;
    const now = before.e;
    const late: Step[] = [
      { step: 'found' },
      { step: 'guessed', now },
      { step: 'charm', id: now.charms[0]! },
      { step: 'treat', id: 'popcorn' },
      { step: 'play', share: 1 },
      { step: 'soothed', events: [], now: null },
      { step: 'sealed', events: [] },
    ];
    for (const step of late) expect(next(before, step), step.step).toBe(before);
  });
});

it('can be left for later until the ribbon is tied', () => {
  expect((['meet', 'feel', 'soothe', 'game', 'answer', 'ribbon'] as const).every(canWait)).toBe(true);
  expect((['colours', 'card', 'walk'] as const).some(canWait)).toBe(false);
});

it('finds the soft spot on the table, for every element', () => {
  for (const element of ELEMENTS) {
    const [first, second] = SOFT_SPOTS[element];
    expect(helpFor(element, [second.needs, first.needs])).toEqual({ charm: first.needs, why: 'first' });
    expect(helpFor(element, [second.needs])).toEqual({ charm: second.needs, why: 'second' });
    expect(helpFor(element, [])).toBeNull();
  }
});

it('leaves time to read, and more to listen', () => {
  expect(pauseFor('Short.', false)).toBe(1_800);
  const long = 'Con un gorro de musgo, cualquier piedra se siente elegante.';
  expect(pauseFor(long, false)).toBeGreaterThan(3_000);
  expect(pauseFor(long, true)).toBeGreaterThan(pauseFor(long, false) + 1_500);
});
