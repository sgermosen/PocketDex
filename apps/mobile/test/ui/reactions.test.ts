import { content } from '@game/content';
import type { GameEvent, PlayerState } from '@game/core';
import { newPlayer } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenId } from '../../src/contracts/nav.ts';
import type { Scene } from '../../src/fx/reactions.ts';
import { answerTo, REACTIONS, UNDISTURBED, wentBackNote } from '../../src/fx/reactions.ts';
import { isIconName } from '../../src/ui/icons/names.ts';

const player = newPlayer(content, { id: 'p1', now: 0, guest: true });
const friend = { uid: 'c1', speciesId: content.species[0]!.id, level: 3 } as PlayerState['creatures'][string];
const scene = (screen: ScreenId = 'globe'): Scene => ({
  content,
  player: { ...player, creatures: { c1: friend } },
  t: createTranslator('en'),
  screen,
  open: vi.fn() as Scene['open'],
  go: vi.fn() as Scene['go'],
});
const stage = content.realms[0]!.stages[0]!;

describe('whoever could not come home', () => {
  const [one, other] = content.species as [(typeof content.species)[0], (typeof content.species)[0]];
  it.each(['en', 'es'])('is named, and several are counted (%s)', (language) => {
    const t = createTranslator(language);
    const alone = wentBackNote({ species: [one.id], clock: false }, content, t);
    expect(alone.text).toContain(one.name);
    expect(alone.species).toBe(one);
    const three = wentBackNote({ species: [other.id, one.id, one.id], clock: true }, content, t);
    expect(three.text).toMatch(/3 Brumigos/);
    expect(three.text).toMatch(/clock|reloj/);
  });
});

describe('answers to what happens in the game', () => {
  it('rewards fly to their place and are heard', () => {
    const { fly, sounds, touch } = answerTo(
      [
        { type: 'light', amount: 4, reason: 'walk' },
        { type: 'wallet', currency: 'buttons', amount: 25, reason: 'quest' },
        { type: 'wallet', currency: 'thread', amount: 8, reason: 'quest' },
      ] as GameEvent[],
      scene(),
    );
    expect(fly.map(({ to, amount }) => [to, amount])).toEqual([
      ['light', 4],
      ['buttons', 25],
      ['thread', 8],
    ]);
    expect(sounds.map(({ id }) => id)).toEqual(['buttons-in-jar', 'thread-gained']);
    expect(touch).toBe('light');
  });

  it('spending is silent: the button that was pressed has already answered', () => {
    const { fly, sounds, notes } = answerTo(
      [
        { type: 'wallet', currency: 'buttons', amount: -25, reason: 'shop' },
        { type: 'light', amount: -2, reason: 'encounter' },
      ] as GameEvent[],
      scene(),
    );
    expect([fly, sounds, notes]).toEqual([[], [], []]);
  });

  it('what was bought goes to its place, and nobody is praised for it', () => {
    const hat = content.cosmetics[0]!.id;
    const paid = { type: 'wallet', currency: 'buttons', amount: -60, reason: 'shop' };
    const things = [
      { type: 'item', id: content.items[0]!.id, qty: 1 },
      { type: 'cosmetic', id: hat },
    ];
    for (const thing of things) {
      const bought = [paid, thing, { type: 'bought', offer: 'any', grants: [] }] as unknown as GameEvent[];
      const { fly, sounds, touch, notes, fx } = answerTo(bought, scene('shop'));
      expect(fly).toHaveLength(1);
      expect(sounds.map(({ id }) => id)).toEqual(['buttons-in-jar']);
      expect([touch, notes, fx]).toEqual(['light', [], null]);
      // the same thing as a present is a reward
      expect(answerTo([thing] as unknown as GameEvent[], scene('shop')).sounds.map(({ id }) => id)).toEqual(['reward']);
    }
  });

  it('never more than two sounds and one tick in the hand at once', () => {
    const events = [
      { type: 'level.up', level: 4 },
      { type: 'item', id: content.items[0]!.id, qty: 1 },
      { type: 'light', amount: 4, reason: 'walk' },
      { type: 'stage.cleared', stage: stage.id },
      { type: 'creature.joined', creature: friend },
    ] as GameEvent[];
    const { sounds, touch, fx, notes } = answerTo(events, scene());
    expect(sounds.map(({ id }) => id)).toEqual(['level-up', 'goal-reached']);
    expect(touch).toBe('success');
    // confetti is bigger than a burst of light
    expect(fx).toBe('confetti');
    expect(notes.map(({ text }) => text)).toEqual([
      'Keeper level 4!',
      expect.stringContaining(stage.title),
      expect.stringContaining(content.species[0]!.name),
    ]);
  });

  it('nobody says good night when the moon covers the sun', () => {
    const covered = [{ type: 'sleepy', reason: 'eclipse' }] as GameEvent[];
    // there Wick says it
    expect(answerTo(covered, scene('globe')).notes).toEqual([]);
    expect(answerTo(covered, scene('encounter')).notes).toEqual([
      expect.objectContaining({ text: createTranslator('en')('common.error.eclipse'), icon: 'eclipse-glasses' }),
    ]);
    const evening = [{ type: 'sleepy', reason: 'minutes' }] as GameEvent[];
    expect(answerTo(evening, scene('globe')).notes).toHaveLength(1);
  });

  it('a note does not repeat what the screen already shows', () => {
    const up = [{ type: 'creature.level', uid: 'c1', level: 4 }] as GameEvent[];
    expect(answerTo(up, scene('globe')).notes).toHaveLength(1);
    expect(answerTo(up, scene('creature')).notes).toEqual([]);
    const ready = [{ type: 'pot.ready', pot: 0 }] as unknown as GameEvent[];
    expect(answerTo(ready, scene('garden')).notes).toEqual([]);
    const s = scene('globe');
    answerTo(ready, s).notes[0]?.onPress?.();
    expect(s.go).toHaveBeenCalledWith('garden');
  });

  it('a task of a festival leads to its poster, everything else to the board', () => {
    const done = (id: string, screen: ScreenId = 'globe') => {
      const s = scene(screen);
      const [note] = answerTo([{ type: 'quest.done', id }], s).notes;
      note?.onPress?.();
      return { icon: note?.icon, open: vi.mocked(s.open).mock.calls };
    };
    const walk = content.quests.find(({ tier }) => tier === 'walk')!;
    expect(done(walk.id)).toEqual({ icon: 'quests', open: [['quests']] });
    expect(done(walk.id, 'festival').open).toEqual([['quests']]);
    expect(done(walk.id, 'quests').icon).toBeUndefined();
    for (const { theme, quests } of content.events)
      for (const { id } of quests) expect(done(id), id).toEqual({ icon: theme.icon, open: [['festival']] });
    const [task] = content.events[0]!.quests;
    // the poster shows it already. The board does not have it
    expect(done(task!.id, 'festival').icon).toBeUndefined();
    expect(done(task!.id, 'quests').open).toEqual([['festival']]);
  });

  it('a full jar leads to the kitchen table, and there it needs no words', () => {
    const { id } = content.quests.find(({ tier }) => tier === 'family')!;
    const full = [{ type: 'quest.done', id }] as GameEvent[];
    const s = scene('globe');
    const [note] = answerTo(full, s).notes;
    expect(note?.icon).toBe('jar');
    note?.onPress?.();
    expect(s.go).toHaveBeenCalledWith('family');
    expect(s.open).not.toHaveBeenCalled();
    const there = answerTo(full, scene('family'));
    expect(there.notes).toEqual([]);
    expect(there.sounds.map((one) => one.id)).toEqual(['goal-reached']);
  });

  it('a nickname is used when a creature has one', () => {
    const s = scene();
    s.player.creatures.c1!.nickname = 'Pancake';
    expect(answerTo([{ type: 'creature.level', uid: 'c1', level: 4 }] as GameEvent[], s).notes[0]?.text).toContain(
      'Pancake',
    );
    delete s.player.creatures.c1!.nickname;
  });

  it('leaves the moments of an encounter to the encounter', () => {
    for (const type of ['purified', 'slipped', 'glowup', 'match.result', 'together', 'outing.ended'])
      expect(REACTIONS, type).not.toHaveProperty([type]);
    expect(Object.keys(REACTIONS).filter((type) => type.startsWith('encounter'))).toEqual([]);
    expect(UNDISTURBED.has('encounter')).toBe(true);
    expect(UNDISTURBED.has('globe')).toBe(false);
  });

  it('every item of the game flies with a picture of its own', () => {
    const events = content.items.map(({ id }) => ({ type: 'item', id, qty: 1 })) as GameEvent[];
    const { fly } = answerTo(events, scene());
    expect(fly).toHaveLength(content.items.length);
    fly.forEach(({ icon }, i) => {
      expect(isIconName(icon), content.items[i]!.id).toBe(true);
      if (content.items[i]!.icon !== 'gift') expect(icon, content.items[i]!.id).not.toBe('gift');
    });
  });

  it('works in every language', () => {
    const events = [
      { type: 'level.up', level: 4 },
      { type: 'walk.goal' },
      { type: 'sleepy' },
      { type: 'chime' },
      { type: 'charm.mastery', element: 'cozy' },
    ] as unknown as GameEvent[];
    const { notes } = answerTo(events, { ...scene(), t: createTranslator('es') });
    expect(notes).toHaveLength(5);
    for (const { text } of notes) expect(text).not.toMatch(/shell\.|common\.|\{|\}/);
  });
});
