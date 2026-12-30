import { content, contentWith } from '@game/content';
import type { Command, ElementId, GameEvent, PlayerState, Profile, SpawnKind, Species } from '@game/core';
import { DAY, DEFAULT_LIVE, ELEMENTS, effectOn, execute, MOODS, newPlayer, SOFT_SPOTS } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { Scene, Step } from '../../src/features/encounter/beats.ts';
import { begin, canWait, FACE_MIST, helpFor, LAST_MIST, mistShown, next } from '../../src/features/encounter/beats.ts';
import { pauseOf, TOUCH_MS } from '../../src/features/encounter/pace.ts';
import type { Listeners } from '../../src/features/encounter/wick.ts';
import { wickSays } from '../../src/features/encounter/wick.ts';
import { mistIn } from '../../src/features/welcome/meeting.ts';
import { pauseFor } from '../../src/meet/pace.ts';
import { veilOf } from '../../src/stage/effects/veil.ts';
import { stayFor } from '../../src/ui/shell/toasts.ts';

const WEDNESDAY = Date.parse('2026-10-14T14:00:00Z');
type Effect = 'soft' | 'plain' | 'prickly';

/** A meeting with the real rules behind it. What the screen does with commands and answers happens here in one line each. */
class Meeting {
  player: PlayerState;
  scene: Scene;
  readonly species: Species;
  /** Mist for the eye after every step. */
  readonly mist: number[] = [];

  constructor({ who = 'snoozle', kind = 'walkby' as SpawnKind, profile = {} as Partial<Profile> } = {}) {
    this.player = newPlayer(content, {
      id: 'p1',
      now: WEDNESDAY,
      guest: true,
      profile: { ageBand: 'adult', ...profile },
    });
    this.run({ type: 'outing.start', together: true });
    const spawn = { id: 'x', speciesId: who, kind, ring: 0, prismatic: false, size: 'normal', placeSeed: 1 } as const;
    this.player = { ...this.player, personal: [{ ...spawn, bornAt: WEDNESDAY, expiresAt: WEDNESDAY + DAY }] };
    this.run({ type: 'purify.start', from: { kind: 'personal', id: 'x' }, mode: 'steps' });
    this.species = content.speciesById.get(who)!;
    this.scene = begin(this.player.encounter!, this.species.mood);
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
    return this.scene.e.charms.find((one) => effectOn(one, this.species) === effect);
  }
  /** One round with the charm that has this effect, or another one when it is not on the table. */
  soothe(effect: Effect, score: number): this {
    const id = this.charm(effect) ?? this.charm('plain')!;
    this.step({ step: 'charm', id }).step({ step: 'go' }).step({ step: 'play', share: 1 });
    const { treat } = this.scene;
    const given = treat && this.player.bag[treat] ? { treat } : {};
    const events = this.run({ type: 'purify.round', charm: id, score, ...given });
    return this.step({ step: 'soothed', events, now: this.player.encounter });
  }
  seal(duet = false): this {
    return this.step({ step: 'sealed', events: this.run({ type: 'purify.seal', quality: 1, duet }) });
  }
  /** The phone was put away and opened again. */
  restart(): this {
    this.scene = begin(this.player.encounter!, this.species.mood);
    return this;
  }
}

describe('a meeting that goes well', () => {
  it('leads from the Mist to the card', () => {
    const meeting = new Meeting();
    expect(meeting.scene.beat).toBe('meet');
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('feel');
    expect(meeting.feel().scene).toMatchObject({ beat: 'feel', hint: false, found: false });
    expect(meeting.step({ step: 'found' }).scene).toMatchObject({ beat: 'feel', found: true });
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('soothe');
    // a soft spot and a good game are enough for somebody common
    expect(meeting.soothe('soft', 1).scene).toMatchObject({
      beat: 'answer',
      answer: { to: 'ribbon', round: { effect: 'soft' } },
    });
    expect(meeting.step({ step: 'go' }).scene).toMatchObject({ beat: 'ribbon', charm: null, answer: null });
    expect(meeting.seal(true).scene).toMatchObject({
      beat: 'colours',
      friend: { isNew: true, duet: true, grade: 'perfect' },
    });
    // the rules have forgotten it, the screen has not
    expect(meeting.player.encounter).toBeNull();
    expect(meeting.scene.e.speciesId).toBe('snoozle');
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('card');
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('card');
  });

  it('plays the same with somebody who came with a stage', () => {
    const meeting = new Meeting({ kind: 'stage' })
      .step({ step: 'go' })
      .feel()
      .step({ step: 'found' })
      .step({ step: 'go' });
    expect(meeting.soothe('soft', 1).step({ step: 'go' }).seal().step({ step: 'go' }).scene.beat).toBe('card');
  });

  it('lets the Mist only ever get less, and keeps the last of it for the ribbon', () => {
    const meeting = new Meeting({ who: 'fortling', profile: { helper: 'explorer' } });
    expect(mistShown(meeting.scene)).toBe(1);
    meeting.step({ step: 'go' }).feel('wrong').step({ step: 'found' }).step({ step: 'go' });
    // now there is a face in it, and every round takes something away
    const seen = [meeting.mist.at(-1)!];
    expect(seen).toEqual([FACE_MIST]);
    while (meeting.scene.beat === 'soothe') seen.push(meeting.soothe('plain', 0.8).step({ step: 'go' }).mist.at(-1)!);
    expect(seen.length).toBeGreaterThan(2);
    expect(new Set(seen).size).toBe(seen.length);
    expect(meeting.scene.beat).toBe('ribbon');
    expect(meeting.mist.at(-1)).toBe(LAST_MIST);
    meeting.seal();
    expect(meeting.mist.at(-1)).toBe(LAST_MIST);
    meeting.step({ step: 'go' });
    expect(meeting.mist.at(-1)).toBe(0);
    expect(meeting.mist).toEqual([...meeting.mist].sort((a, b) => b - a));
  });

  it('leaves a face that can be read when somebody asks how it feels, in the very first meeting too', () => {
    // the veil in front of a face, looked at on the stage: with 0.4 of it a streak of Mist still hides the eyes for seconds
    expect(veilOf(1)).toBe(1);
    for (const asked of [FACE_MIST, mistIn('feel')]) expect(veilOf(asked)).toBeLessThan(0.3);
    expect(veilOf(LAST_MIST)).toBeGreaterThan(0.1);
  });

  it('does not bring the Mist back when a round has helped less than its game has shown', () => {
    const meeting = new Meeting({ who: 'hushabye', profile: { helper: 'explorer' } });
    meeting.step({ step: 'go' }).feel('wrong').step({ step: 'found' }).step({ step: 'go' });
    while (meeting.scene.beat === 'soothe') meeting.soothe('prickly', 0).step({ step: 'go' });
    expect(meeting.scene.beat).toBe('walk');
    expect(meeting.mist).toEqual([...meeting.mist].sort((a, b) => b - a));
  });
});

describe('naming the feeling', () => {
  it('helps after a face that did not fit, and waits until the right one was found', () => {
    const meeting = new Meeting().step({ step: 'go' }).feel('wrong');
    expect(meeting.scene).toMatchObject({ beat: 'feel', hint: true, found: false, e: { feeling: 'helped' } });
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('feel');
    expect(meeting.step({ step: 'found' }).scene).toMatchObject({ hint: false, found: true });
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('soothe');
  });

  it('remembers what was touched, for a question that comes back after a few steps', () => {
    const meeting = new Meeting().step({ step: 'go' }).feel('wrong');
    const other = meeting.scene.e.feelings.find((one) => one !== 'sleepy')!;
    for (const face of [other, other, 'sleepy'] as const) meeting.step({ step: 'touched', face });
    expect(meeting.scene.touched).toEqual([other, 'sleepy']);
  });
});

describe('soothing', () => {
  const ready = (options?: ConstructorParameters<typeof Meeting>[0]) =>
    new Meeting(options).step({ step: 'go' }).feel('wrong').step({ step: 'found' }).step({ step: 'go' });

  it('waits until somebody has chosen, and only takes what lies on the table', () => {
    const meeting = ready();
    const missing = ELEMENTS.find((one) => !meeting.scene.e.charms.includes(one))!;
    expect(meeting.step({ step: 'go' }).step({ step: 'charm', id: missing }).scene).toMatchObject({
      beat: 'soothe',
      charm: null,
    });
    const [first, second] = meeting.scene.e.charms as [ElementId, ElementId];
    // two thumbs: the first one counts
    expect(meeting.step({ step: 'charm', id: first }).step({ step: 'charm', id: second }).scene.charm).toBe(first);
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('game');
  });

  it('gives one treat at most, and takes it back', () => {
    const meeting = ready();
    const treat = (id: string) => meeting.step({ step: 'treat', id }).scene.treat;
    expect([treat('popcorn'), treat('strawberry'), treat('strawberry'), treat('popcorn')]).toEqual([
      'popcorn',
      'strawberry',
      null,
      'popcorn',
    ]);
    meeting.step({ step: 'charm', id: meeting.scene.e.charms[0]! });
    expect(treat('popcorn')).toBe('popcorn');
  });

  it('shows a treat in the answer only when the rules have taken it', () => {
    const round = (popcorn: number) => {
      const meeting = ready().step({ step: 'treat', id: 'popcorn' });
      meeting.player = { ...meeting.player, bag: { popcorn } };
      return meeting.soothe('plain', 0.5).scene;
    };
    expect(round(1)).toMatchObject({ beat: 'answer', treat: 'popcorn' });
    // somebody has given the last one away while the game was running
    expect(round(0)).toMatchObject({ beat: 'answer', treat: null });
  });

  it('goes on with new charms when the Mist is still there', () => {
    const meeting = ready().soothe('prickly', 0);
    expect(meeting.scene).toMatchObject({ beat: 'answer', answer: { to: 'soothe' }, e: { round: 2 } });
    expect(meeting.step({ step: 'go' }).scene).toMatchObject({
      beat: 'soothe',
      charm: null,
      treat: null,
      answer: null,
    });
  });

  it('ends with a little walk when the last round was not enough', () => {
    const meeting = ready({ who: content.species.find(({ rarity }) => rarity === 'epic')!.id });
    while (meeting.scene.e.round < meeting.scene.e.rounds) {
      meeting.soothe('prickly', 0);
      expect(meeting.step({ step: 'go' }).scene.beat).toBe('soothe');
    }
    const left = mistShown(meeting.scene);
    expect(meeting.soothe('prickly', 0).scene).toMatchObject({ beat: 'answer', answer: { to: 'walk' }, trail: 150 });
    expect(meeting.player.encounter).toBeNull();
    expect(meeting.step({ step: 'go' }).scene.beat).toBe('walk');
    // the last round has cleared something as well, and nothing of it comes back
    expect(mistShown(meeting.scene)).toBeLessThan(left);
  });
});

describe('after a restart', () => {
  it('begins where the rules are, in every phase', () => {
    const meeting = new Meeting();
    expect(meeting.restart().scene.beat).toBe('meet');
    meeting.step({ step: 'go' }).feel();
    expect(meeting.restart().scene.beat).toBe('soothe');
    // in the middle of a game: the same round once more
    meeting.step({ step: 'charm', id: meeting.scene.e.charms[0]! }).step({ step: 'go' });
    expect(meeting.restart().scene).toMatchObject({ beat: 'soothe', charm: null, e: { round: 1 } });
    meeting.soothe('soft', 1);
    expect(meeting.restart().scene.beat).toBe('ribbon');
    expect(mistShown(meeting.scene)).toBe(LAST_MIST);
  });
});

describe('steps that come too late', () => {
  it('change nothing', () => {
    const meeting = new Meeting();
    const before = meeting.scene;
    const now = before.e;
    const late: Step[] = [
      { step: 'found' },
      { step: 'guessed', now },
      { step: 'touched', face: 'sleepy' },
      { step: 'charm', id: now.charms[0]! },
      { step: 'treat', id: 'popcorn' },
      { step: 'play', share: 1 },
      { step: 'soothed', events: [], now: null },
      { step: 'sealed', events: [] },
    ];
    for (const step of late) expect(next(before, step), step.step).toBe(before);
  });
});

describe.each(['en', 'es'])('what Wick says (%s)', (language) => {
  const t = createTranslator(language);
  const said = ({ scene, species }: Meeting, listeners: Partial<Listeners> = {}) =>
    wickSays(scene, species, { helper: 'classic', helped: false, aloud: false, ...listeners }, t)?.text ?? null;
  const ready = (options?: ConstructorParameters<typeof Meeting>[0]) =>
    new Meeting(options).step({ step: 'go' }).feel().step({ step: 'found' }).step({ step: 'go' });

  it('asks for the feeling, and talks about the body after a face that did not fit', () => {
    const meeting = new Meeting();
    expect(said(meeting)).toBe(t('encounter.meet.somebody'));
    meeting.step({ step: 'go' });
    expect(said(meeting)).toBe(t('encounter.feel.ask'));
    // whoever cannot read has to hear the three words, in a sentence that begins as sentences do
    const [first, second, third] = meeting.scene.e.feelings.map((mood) => t(`common.mood.${mood}`));
    const aloud = said(meeting, { aloud: true });
    for (const word of [first!, second!.toLowerCase(), third!.toLowerCase()]) expect(aloud).toContain(word);
    expect(said(meeting.feel('wrong'))).toBe(t('encounter.hint.sleepy'));
    expect(said(meeting.step({ step: 'found' }))).toContain(t('common.mood.sleepy'));
  });

  it('gives the reason for a charm that lies on the table, and little ones hear it with the question', () => {
    const meeting = ready();
    const question = t('encounter.soothe.ask');
    const { why } = helpFor(meeting.species, meeting.scene.e.charms)!;
    const reason = why === 'own' ? meeting.species.softSpot!.because : t(`common.because.dream.${why}`);
    expect(said(meeting)).toBe(question);
    expect(said(meeting, { helped: true })).toBe(reason);
    expect(said(meeting, { helper: 'little', helped: true })).toBe(`${question} ${reason}`);
    expect(said(meeting.soothe('prickly', 0).step({ step: 'go' }))).toBe(t('encounter.soothe.next'));
  });

  it('explains what this charm has done, and never that somebody was wrong', () => {
    for (const charm of ELEMENTS) {
      const meeting = ready();
      meeting.scene = { ...meeting.scene, beat: 'answer' };
      const effect = effectOn(charm, meeting.species);
      const round = { type: 'encounter.round', charm, effect, byCharm: 10, byGame: 10, byTreat: 0, mist: 10 } as const;
      const answer = (favouriteTreat: boolean) => {
        meeting.scene = { ...meeting.scene, answer: { round: { ...round, favouriteTreat }, to: 'soothe' } };
        return said(meeting);
      };
      const [first] = SOFT_SPOTS.dream;
      const { needs, because } = meeting.species.softSpot!;
      const expected = {
        soft: needs === charm ? because : t(`common.because.dream.${first.needs === charm ? 'first' : 'second'}`),
        plain: t('common.effect.plain'),
        prickly: t('common.grumble.dream'),
      }[effect];
      expect(answer(false), charm).toBe(expected);
      expect(answer(true), charm).toBe(effect === 'plain' ? t('encounter.soothe.favourite') : expected);
    }
  });

  it('tells the reason that only this one has, in the language of the family', () => {
    const { speciesById } = contentWith(DEFAULT_LIVE, language);
    for (const id of ['flaplet', 'creakle', 'hushabye']) {
      const own = speciesById.get(id)!;
      const { needs, because } = own.softSpot!;
      const meeting = ready({ who: id });
      const e = { ...meeting.scene.e, charms: [...meeting.scene.e.charms.filter((one) => one !== needs), needs] };
      const help = wickSays({ ...meeting.scene, e }, own, { helper: 'classic', helped: true, aloud: false }, t);
      expect(help?.text).toBe(because);
      const round = { type: 'encounter.round', charm: needs, effect: 'soft', byCharm: 80, byGame: 10 } as const;
      const answer = { round: { ...round, byTreat: 0, favouriteTreat: false, mist: 0 }, to: 'ribbon' } as const;
      expect(
        wickSays(
          { ...meeting.scene, beat: 'answer', answer },
          own,
          { helper: 'little', helped: false, aloud: true },
          t,
        ),
      ).toEqual({
        text: because,
        face: 'laughing',
      });
    }
  });

  it('says where it waits after the last round', () => {
    const walk = (kind: SpawnKind) => {
      const meeting = ready({ who: 'hushabye', kind });
      while (meeting.player.encounter) meeting.soothe('prickly', 0).step({ step: 'go' });
      return said(meeting);
    };
    expect(walk('walkby')).toContain('150');
    expect(walk('stage')).toBe(t('encounter.walk.here'));
  });

  it('is silent while somebody plays, draws or looks at the colours', () => {
    const { scene, species } = ready();
    for (const beat of ['game', 'ribbon', 'colours', 'card'] as const)
      expect(
        wickSays({ ...scene, beat }, species, { helper: 'little', helped: true, aloud: true }, t),
        beat,
      ).toBeNull();
  });
});

it('can be left for later until the ribbon is tied', () => {
  expect((['meet', 'feel', 'soothe', 'game', 'answer', 'ribbon'] as const).every(canWait)).toBe(true);
  expect((['colours', 'card', 'walk'] as const).some(canWait)).toBe(false);
});

it('finds the soft spot on the table, for every element', () => {
  for (const element of ELEMENTS) {
    const [first, second] = SOFT_SPOTS[element];
    expect(helpFor({ element }, [second.needs, first.needs])).toEqual({ charm: first.needs, why: 'first' });
    expect(helpFor({ element }, [second.needs])).toEqual({ charm: second.needs, why: 'second' });
    expect(helpFor({ element }, [])).toBeNull();
  }
});

it('prefers the soft spot that only this one has', () => {
  for (const species of content.species.filter((one) => one.softSpot)) {
    const { needs } = species.softSpot!;
    const [first, second] = SOFT_SPOTS[species.element];
    expect(helpFor(species, [first.needs, second.needs, needs]), species.id).toEqual({ charm: needs, why: 'own' });
    expect(helpFor(species, [second.needs, first.needs]), species.id).toEqual({ charm: first.needs, why: 'first' });
  }
});

it('shows the right face when an update has changed the feeling in the middle of a meeting', () => {
  const { player, species } = new Meeting({ who: 'creakle' });
  const others = MOODS.filter((one) => one !== species.mood).slice(0, 3);
  const old = { ...player.encounter!, feelings: others };
  const scene = next(begin(old, species.mood), { step: 'go' });
  expect(scene.e.feelings).toEqual([others[0], others[1], species.mood]);
  // the rules take it, and the face is still there while the others lie down
  const guess = { type: 'purify.feeling', guess: species.mood } as const;
  const told = execute({ ...player, encounter: old }, guess, { now: WEDNESDAY, tz: 0, content });
  if (!told.ok) throw new Error(told.error);
  const after = next(scene, { step: 'guessed', now: told.state.encounter! });
  expect(after.e).toMatchObject({ phase: 'soothe', feeling: 'right', feelings: scene.e.feelings });
});

it('leaves as much time to read a sentence as a note of the game does', () => {
  expect(pauseFor('Short.')).toBe(1_800);
  const long = 'Con un gorro de musgo, cualquier piedra se siente elegante.';
  for (const aloud of [true, false])
    expect(pauseOf({ beat: 'answer', found: true, charm: 'cozy' }, long, aloud)).toBe(pauseFor(long));
  // whoever begins to read when a note has been noticed is through with it at the same time
  expect(pauseFor(long)).toBeGreaterThan(stayFor(long, 1) - 1_200);
});

it('waits for somebody in every beat in which there is something to do', () => {
  const idle = { found: false, charm: null };
  for (const beat of ['feel', 'soothe', 'game', 'ribbon', 'colours', 'card', 'walk'] as const)
    expect(pauseOf({ beat, ...idle }, 'What does it need?', true), beat).toBeNull();
  // the Mist parts by itself, a found face and a chosen charm lead on
  expect(pauseOf({ beat: 'meet', ...idle }, 'Somebody is in there.', false)).toBe(1_600);
  expect(pauseOf({ beat: 'feel', ...idle, found: true }, 'Yes! Sleepy.', false)).toBe(900);
  expect(pauseOf({ beat: 'soothe', ...idle, charm: 'cozy' }, 'What does it need?', true)).toBe(650);
});

it('opens the picture for whoever cannot wait before the shortest answer ends by itself', () => {
  expect(TOUCH_MS.answer).toBeLessThan(pauseFor(''));
});

it('never cuts off a sentence that is read to somebody', () => {
  const words = 'Dreams come easily under a blanket.';
  for (const beat of ['meet', 'feel', 'answer'] as const)
    expect(pauseOf({ beat, found: true, charm: null }, words, true), beat).toBe(pauseFor(words));
});
