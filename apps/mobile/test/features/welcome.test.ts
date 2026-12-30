import { content } from '@game/content';
import type { AgeBand } from '@game/core';
import { charmEffect, DEFAULT_AVATAR, ONBOARDED_FLAG, STARTER_FLAG } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Beat } from '../../src/features/welcome/beats.ts';
import { BEAT_FLAG, beatBefore, beatOf } from '../../src/features/welcome/beats.ts';
import { fitsBeside } from '../../src/features/welcome/beside.ts';
import type { Draft } from '../../src/features/welcome/keeper.ts';
import { lookOf, readAloudFor, UNTOUCHED, withLook } from '../../src/features/welcome/keeper.ts';
import type { Step } from '../../src/features/welcome/meeting.ts';
import { canGoBack, mistIn } from '../../src/features/welcome/meeting.ts';
import { questionAt } from '../../src/features/welcome/question.ts';
import { rehearsalFor } from '../../src/features/welcome/rehearsal.ts';

const playing = (flags: Record<string, number> = {}): Beat => beatOf({ phase: 'playing', flags });

describe('where the welcome begins', () => {
  it('begins with the lantern when nobody has played here yet', () => {
    expect(beatOf({ phase: 'new', flags: {} })).toBe(1);
    expect(beatOf({ phase: 'loading', flags: {} })).toBe(1);
  });

  it('begins with the keeper as soon as there is a player: nobody is asked for an age twice', () => {
    expect(playing()).toBe(3);
    expect(playing({ 'tip:weather': 12 })).toBe(3);
  });

  it('goes on with the story or the three friends', () => {
    expect(playing({ [BEAT_FLAG]: 4 })).toBe(4);
    expect(playing({ [BEAT_FLAG]: 5 })).toBe(5);
  });

  it('never trusts a number that makes no sense', () => {
    expect(playing({ [BEAT_FLAG]: 1 })).toBe(3);
    expect(playing({ [BEAT_FLAG]: 6 })).toBe(5);
    expect(playing({ [BEAT_FLAG]: -4 })).toBe(3);
  });

  it('stands at the door when the first friend is there', () => {
    expect(playing({ [STARTER_FLAG]: 1_780_000_000_000 })).toBe(7);
    expect(playing({ [STARTER_FLAG]: 1_780_000_000_000, [BEAT_FLAG]: 4, [ONBOARDED_FLAG]: 1 })).toBe(7);
  });
});

describe('the way back', () => {
  it('leads one beat back', () => {
    expect(([2, 3, 4, 5, 6] as const).map((beat) => beatBefore(beat, true))).toEqual([1, 2, 3, 4, 5]);
  });

  it('ends at the lantern and at the door', () => {
    expect(beatBefore(1, true)).toBeNull();
    expect(beatBefore(7, true)).toBeNull();
  });

  it('never leads a child with an account to the question for its age', () => {
    expect(beatBefore(3, false)).toBeNull();
    expect(beatBefore(4, false)).toBe(3);
  });
});

describe('the first meeting', () => {
  const starters = content.starters.map((id) => content.speciesById.get(id)!);
  const players = Array.from({ length: 60 }, (_, i) => `player-${i}`);

  it('has three first friends to choose from', () => {
    expect(starters.map(({ id }) => id)).toEqual(['fortling', 'plumpo', 'snoozle']);
  });

  it.each(starters)('offers one soft and two nice charms for $name, never a grumble', (species) => {
    for (const player of players) {
      const { charms, soft } = rehearsalFor(species, player);
      expect(charms.map((charm) => charmEffect(charm, species.element)).sort()).toEqual(['plain', 'plain', 'soft']);
      expect(new Set(charms).size).toBe(3);
      expect(charmEffect(soft, species.element)).toBe('soft');
      expect(charms).toContain(soft);
    }
  });

  it.each(starters)('shows three different faces for $name, one of them is right', (species) => {
    for (const player of players) {
      const { feelings } = rehearsalFor(species, player);
      expect(new Set(feelings).size).toBe(3);
      expect(feelings).toContain(species.mood);
    }
  });

  it('puts the right answer at every place, but always at the same one for the same player', () => {
    const [fortling] = starters;
    const places = new Set(players.map((player) => rehearsalFor(fortling!, player).feelings.indexOf('shy')));
    expect([...places].sort()).toEqual([0, 1, 2]);
    expect(rehearsalFor(fortling!, 'player-7')).toEqual(rehearsalFor(fortling!, 'player-7'));
  });

  it('never puts a face beside the right one that looks nearly the same', () => {
    for (const player of players) expect(rehearsalFor(starters[0]!, player).feelings).not.toContain('scared');
  });
});

describe('the keeper before "That is me"', () => {
  const profile = (ageBand: AgeBand, avatar = DEFAULT_AVATAR) => ({ ageBand, avatar });
  /** Somebody touches a choice of the picker. */
  const touch = (draft: Draft, ageBand: AgeBand, change: Partial<typeof DEFAULT_AVATAR>): Draft => {
    const before = lookOf(profile(ageBand), draft);
    return withLook(draft, before, { ...before, ...change });
  };

  it('begins as tall as the age that somebody has said', () => {
    const bodies = (['little', 'kid', 'tween', 'adult'] as const).map((age) => lookOf(profile(age), UNTOUCHED).body);
    expect(bodies).toEqual(['small', 'medium', 'medium', 'tall']);
  });

  it('keeps every touch when somebody goes back and says another age, and the body still follows', () => {
    const draft = touch(touch(UNTOUCHED, 'little', { hair: 'puffs' }), 'little', { aid: 'glasses' });
    const now = lookOf(profile('adult'), draft);
    expect(now).toMatchObject({ hair: 'puffs', aid: 'glasses', body: 'tall' });
  });

  it('never changes a body that somebody has chosen', () => {
    const draft = touch(UNTOUCHED, 'little', { body: 'tall' });
    expect(lookOf(profile('kid'), draft).body).toBe('tall');
    expect(lookOf(profile('little'), touch(draft, 'little', { hair: 'bun' })).body).toBe('tall');
  });

  it('believes a keeper that was made before more than the age', () => {
    const made = { ...DEFAULT_AVATAR, body: 'medium' as const, hair: 'braids' as const };
    expect(lookOf(profile('adult', made), UNTOUCHED)).toEqual(made);
  });

  it('keeps the name while the look changes', () => {
    expect(touch({ look: {}, name: 'Sunny Robin' }, 'kid', { color: '#3f86d8' }).name).toBe('Sunny Robin');
  });

  it('reads aloud to whoever cannot read yet, and is quiet again when the age was a mistake', () => {
    expect(readAloudFor(null, 'little')).toBe(true);
    expect(readAloudFor('little', 'kid')).toBe(false);
  });

  it('leaves the voice alone for everybody else: somebody may have switched it on', () => {
    expect(readAloudFor(null, 'adult')).toBeNull();
    expect(readAloudFor('kid', 'tween')).toBeNull();
  });
});

describe('the steps of the first meeting', () => {
  const steps: readonly Step[] = ['cloud', 'feel', 'need', 'game', 'because', 'ribbon', 'colours', 'page'];

  it('take a little of the Mist away each, and never give any back', () => {
    const seen = steps.flatMap((step) =>
      step === 'game' ? [mistIn(step), mistIn(step, 0.5), mistIn(step, 1)] : mistIn(step),
    );
    expect(seen).toEqual([...seen].sort((a, b) => b - a));
    expect(seen[0]).toBe(1);
    expect(seen.at(-1)).toBe(0);
  });

  it('leave enough of it for the big moment, whatever a game says about itself', () => {
    expect(mistIn('game', 40)).toBeGreaterThanOrEqual(mistIn('ribbon'));
    expect(mistIn('game', -3)).toBe(mistIn('game'));
    expect(mistIn('ribbon')).toBeGreaterThan(0.3);
  });

  it('can be left until the ribbon is tied', () => {
    expect(steps.filter((step) => !canGoBack(step))).toEqual(['colours', 'page']);
  });
});

describe('the question at the door', () => {
  it('invites for a walk whenever the globe is awake, also a grown-up in the middle of the night', () => {
    expect((['dawn', 'day', 'dusk', 'night'] as const).map((part) => questionAt(null, part))).toEqual(
      Array.from({ length: 4 }, () => 'walk'),
    );
  });

  it('sends a child to bed in the evening, and never before breakfast', () => {
    expect(questionAt('quietHours', 'dusk')).toBe('late');
    expect(questionAt('quietHours', 'night')).toBe('late');
    expect(questionAt('quietHours', 'dawn')).toBe('early');
    expect(questionAt('quietHours', 'day')).toBe('early');
  });

  it('invites nobody while the moon covers the sun', () => {
    expect(questionAt('eclipse', 'day')).toBe('covered');
  });
});

describe('somebody who talks', () => {
  const usual = { width: 390, height: 844, fontScale: 1, back: true };
  const small = { ...usual, width: 320, height: 568 };
  const NANA = 'Nació debajo de dos sillas y una manta, cuando alguien susurró: "Aquí no nos encuentra nadie".';

  it('has the words beside the face on the usual phone, whatever they are', () => {
    for (const id of content.starters) expect(fitsBeside(content.speciesById.get(id)!.moment, usual)).toBe(true);
    expect(fitsBeside(NANA, usual)).toBe(true);
  });
  it('has a long word below the face where it would be torn apart', () => {
    expect(fitsBeside('What does it need?', small)).toBe(true);
    expect(fitsBeside('Hot cocoa needs a marshmallow.', small)).toBe(false);
    expect(fitsBeside('Hot cocoa needs a marshmallow.', { ...small, back: false })).toBe(true);
  });
  it('never fills the screen with a list of single words', () => {
    expect(fitsBeside(NANA, small)).toBe(false);
    // the size of letters that many grandmothers have, on a phone that many of them have
    const grandma = { ...usual, width: 360, height: 640, fontScale: 1.3 };
    expect(fitsBeside('¿Cómo se siente?', grandma)).toBe(true);
    expect(fitsBeside(NANA, grandma)).toBe(false);
  });
});
