import { content } from '@game/content';
import type { MatchAction, MatchEvent, PlayerState, StageDef } from '@game/core';
import {
  addCreature,
  autoAction,
  BALANCE,
  createMatch,
  execute,
  matchFlag,
  newPlayer,
  newStageProgress,
  playMatch,
  suggestTeam,
  targetOf,
} from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { Beat, View } from '../../src/features/match/beats.ts';
import { beatsOf, guestKey, viewOf } from '../../src/features/match/beats.ts';
import { heartsNow, outcomeOf } from '../../src/features/match/outcome.ts';
import { friendsOf } from '../../src/features/match/people.ts';
import type { Move, Solo } from '../../src/features/match/solo.ts';
import { begin, byFit, fitOf, justRight, move, report, sitDown, whoWouldHelp } from '../../src/features/match/solo.ts';
import { heardOf, wordsOf } from '../../src/features/match/words.ts';

const NOW = Date.parse('2026-05-30T15:00:00Z');
const globe = content.realms[0]!;
const stageOf = (id: string): StageDef => globe.stages.find((one) => one.id === id)!;
const PYJAMA = stageOf('ch-04');
const QUILT = stageOf('ch-12');
const trickOf = (id: string) => content.speciesById.get(id)?.trick.id;

/** Somebody with these friends who stands in front of a Cheer-Off, with all other goals behind. */
function at(stage: StageDef, friends: string[], level = 5): PlayerState {
  const player = newPlayer(content, { id: 'p1', now: NOW, guest: true });
  for (const speciesId of friends) addCreature(player, { speciesId, level, origin: 'wild', realm: globe.id, now: NOW });
  const index = globe.stages.indexOf(stage);
  const match = stage.goals.findIndex(({ kind }) => kind === 'match');
  player.realms[globe.id] = {
    ...player.realms[globe.id]!,
    unlocked: true,
    stage: index,
    stages: {
      [stage.id]: {
        ...newStageProgress(stage.goals.length, stage.bonus?.length ?? 0),
        goals: stage.goals.map((goal, i) => (i < match ? targetOf(goal) : 0)),
      },
    },
  };
  return player;
}
const run = (player: PlayerState, solo: Solo) => {
  const result = execute(player, report(solo), { now: NOW, tz: 0, content });
  if (!result.ok) throw new Error(`${result.error}: ${result.message}`);
  return result;
};
/** Plays like somebody with this skill until the end, and looks at every step on the way. */
function playOut(
  solo: Solo,
  skill: number,
  look: (before: Solo, events: MatchEvent[], after: Solo) => void = () => {},
) {
  let now = solo;
  while (now.match.status === 'running') {
    const { lane: _, ...one } = autoAction(now.match, 0, skill)!;
    const step = move(now, one as Move)!;
    look(now, step.events, step.solo);
    now = step.solo;
  }
  return now;
}

describe('one family against the guests', () => {
  it('knows the same end as the rules when it was won', () => {
    const player = at(PYJAMA, ['snoozle', 'fortling', 'plumpo'], 12);
    const solo = playOut(begin(player, PYJAMA, content)!, 0.9);
    expect(solo.match.status).toBe('won');
    const { events, state } = run(player, solo);
    expect(events).toContainEqual({ type: 'match.result', stage: 'ch-04', won: true });
    expect(events.some(({ type }) => type === 'stage.cleared')).toBe(true);
    expect(begin(state, PYJAMA, content)!.setup.seed).not.toBe(solo.setup.seed);
  });

  it('knows the same end when it was not, and the next try is another one with softer guests', () => {
    const player = at(QUILT, ['snoozle'], 2);
    const solo = playOut(begin(player, QUILT, content)!, 0);
    expect(solo.match.status).toBe('lost');
    const { events, state } = run(player, solo);
    expect(events).toContainEqual({ type: 'match.result', stage: 'ch-12', won: false });
    expect(state.flags[matchFlag('ch-12')]).toBe(1);
    const again = begin(state, QUILT, content)!;
    expect(again.setup.seed).not.toBe(solo.setup.seed);
    expect(again.match.foes[0]!.courageMax).toBeLessThan(solo.match.foes[0]!.courageMax);
  });

  it('stays won when somebody has got a heart by walking in the meantime', () => {
    const player = at(PYJAMA, ['snoozle', 'fortling'], 12);
    const solo = playOut(begin(player, PYJAMA, content)!, 0.7);
    const later: PlayerState = structuredClone(player);
    for (const one of Object.values(later.creatures)) one.love = BALANCE.creature.hearts.at(-1)!;
    expect(solo.match.status).toBe('won');
    expect(run(later, solo).events).toContainEqual({ type: 'match.result', stage: 'ch-04', won: true });
  });

  it('swallows what is not possible now: a second touch, or a hug without wind', () => {
    const solo = begin(at(PYJAMA, ['snoozle']), PYJAMA, content)!;
    expect(move(solo, { do: 'guard', timing: 1 })).toBeNull();
    expect(move(solo, { do: 'special', timing: 1 })).toBeNull();
    expect(move(solo, { do: 'swap', to: 0 })).toBeNull();
    expect(solo.moves).toEqual([]);
  });

  it('does not begin without friends, or where nobody waits', () => {
    expect(begin(at(PYJAMA, []), PYJAMA, content)).toBeNull();
    expect(begin(at(PYJAMA, ['snoozle']), stageOf('ch-01'), content)).toBeNull();
  });
});

describe('who sits down on the chairs', () => {
  const crowd = ['snoozle', 'fortling', 'plumpo', 'flaplet', 'blockle', 'duvetta', 'tinpostor'];
  const player = at(PYJAMA, crowd);
  const def = PYJAMA.match!;
  const kindOf = (uid: string) => player.creatures[uid]!.speciesId;

  it('names everybody once, and first the three of Wick', () => {
    const order = byFit(player, def, content);
    expect(order.map(kindOf).sort()).toEqual([...crowd].sort());
    expect(order.slice(0, 3)).toEqual(suggestTeam(player, def, content));
  });

  it('puts a sign on whoever has what a guest needs', () => {
    // the guests are Plumpo, who plays, and Flaplet, who is sweet
    expect(fitOf('flaplet', def, content)).toBe('soft');
    expect(fitOf('snoozle', def, content)).toBe('prickly');
    expect(fitOf('fortling', def, content)).toBe('plain');
    expect(fitOf('nobody', def, content)).toBe('plain');
  });

  it('says for whom somebody is just right', () => {
    const uids = Object.keys(player.creatures);
    const flaplet = uids.find((uid) => kindOf(uid) === 'flaplet')!;
    expect(justRight([uids[0]!, flaplet], player, def, content)).toEqual({ uid: flaplet, guest: 'plumpo' });
    expect(justRight([uids[1]!], player, def, content)).toBeNull();
  });

  it('knows who would love to help, and gives that one a chair', () => {
    const wise = suggestTeam(player, def, content);
    const others = Object.keys(player.creatures).filter((uid) => !wise.includes(uid));
    const helper = whoWouldHelp({ ...player, team: others.slice(0, 3) }, def, content);
    expect(helper).toBe(wise[0]);
    expect(whoWouldHelp({ ...player, team: wise }, def, content)).toBeNull();
    expect(sitDown(['a'], 'b', ['b'])).toEqual(['a', 'b']);
    expect(sitDown(['a', 'b', 'c'], 'd', ['d', 'c', 'x'])).toEqual(['a', 'd', 'c']);
    expect(sitDown(['a', 'b'], 'a', ['a'])).toEqual(['a', 'b']);
  });
});

describe('the last card', () => {
  const ending = (stage: StageDef, friends: string[], level: number, skill: number, team = 3) => {
    const player = at(stage, friends, level);
    player.team = player.team.slice(0, team);
    const round = {
      team: friendsOf(player.team, player, content),
      hearts: player.team.map((uid) => heartsNow(player, uid)),
    };
    const { events, state } = run(player, playOut(begin(player, stage, content)!, skill));
    return outcomeOf(events, state, stage, round, content);
  };

  it('won: the presents of the stage, and love for everybody who was there', () => {
    const end = ending(PYJAMA, ['snoozle', 'fortling', 'plumpo'], 12, 0.9);
    expect(end.won).toBe(true);
    expect(end.grants).toEqual(PYJAMA.rewards);
    expect(end.team).toHaveLength(3);
    for (const { before, after } of end.team) expect(after).toBeGreaterThan(before);
    expect(end.helper).toBeNull();
    expect(end.guardian).toBeNull();
    expect(end.guest?.id).toBe('flaplet');
  });
  it('won against a guardian: it waits outside, and the presents come when it has been helped', () => {
    const end = ending(QUILT, ['snoozle', 'fortling', 'plumpo'], 30, 0.9);
    expect(end.guardian?.id).toBe(QUILT.match!.foes.at(-1)!.speciesId);
    expect(end.grants).toEqual([]);
  });
  it('not tired yet: somebody who was not there would love to help, and nothing is handed out', () => {
    const end = ending(QUILT, ['snoozle', 'fortling', 'plumpo'], 3, 0, 1);
    expect(end).toMatchObject({ won: false, grants: [], guardian: null });
    expect(end.helper).not.toBeNull();
    expect(end.team.map(({ uid }) => uid)).not.toContain(end.helper!.uid);
  });
  it('says nobody when the best ones have been there already', () => {
    expect(ending(QUILT, ['snoozle'], 3, 0).helper).toBeNull();
  });
});

describe('the beats', () => {
  const begun = () => begin(at(QUILT, ['snoozle', 'fortling', 'plumpo'], 8), QUILT, content)!;
  const tell = (before: Solo, one: Move, known = false) => {
    const step = move(before, one)!;
    return { ...step, beats: beatsOf(before.match, step.events, step.solo.match, 0, trickOf, known) };
  };
  const GLAD = { cue: 'clip', clip: 'happy' };
  const times = (beats: Beat[]) => beats.map(({ ms }) => ms).filter((ms) => ms > 0);
  const cues = (beats: Beat[]) => beats.flatMap(({ cue }) => cue ?? []);

  it('a cheer travels, the ribbon of the guest sinks, and then its wind is on the way', () => {
    const { beats, solo } = tell(begun(), { do: 'cheer', timing: 1 });
    expect(times(beats)).toEqual([930, 500, 600]);
    expect(beats[0]).toMatchObject({
      sound: 'cheer-perfect',
      cue: [{ cue: 'cheer', side: 'own', power: 0.8 }, GLAD, GLAD],
    });
    expect(beats[0]!.view.courage[guestKey(0)]).toBe(1);
    expect(beats[1]!.view.courage[guestKey(0)]).toBeLessThan(1);
    expect(beats[2]).toMatchObject({
      sound: 'gust-incoming',
      view: { fan: { element: 'cozy', move: 'puff', hug: null } },
    });
    expect(beats.at(-1)!.view).toEqual(viewOf(solo.match, 0));
  });

  it('the fan opens in the second of the hug and is folded again at the end', () => {
    const { solo } = tell(begun(), { do: 'cheer', timing: 1 });
    const { beats, solo: after } = tell(solo, { do: 'guard', timing: 1 });
    expect(times(beats)).toEqual([930, 500]);
    expect(beats[0]).toMatchObject({ sound: 'hug-the-wind', view: { fan: { hug: 'perfect' } }, words: { say: 'hug' } });
    expect(beats.at(-1)!.view).toEqual(viewOf(after.match, 0));
    expect(beats.at(-1)!.view.fan).toBeNull();
  });

  it('tells once what a friend does to a guest, and then praises the cheer, never twice in the same words', () => {
    const solo = begin(at(PYJAMA, ['flaplet', 'fortling'], 2), PYJAMA, content)!;
    solo.match.foes[0]!.courageMax = 1_000;
    solo.match.foes[0]!.courage = 1_000;
    const said = (known: boolean, log: number) => {
      solo.match.log = log;
      return tell(solo, { do: 'cheer', timing: 1 }, known).beats[1]!.words;
    };
    expect(said(false, 0)).toEqual({ say: 'effect', effect: 'soft' });
    expect(said(true, 2)).toEqual({ say: 'grade', grade: 'perfect', take: 2 });
    expect(said(true, 4)).toEqual({ say: 'grade', grade: 'perfect', take: 1 });
  });

  it('a guest that is half moved begins to smile, once', () => {
    const solo = begun();
    const { courageMax } = solo.match.foes[0]!;
    solo.match.foes[0]!.courageMax = 1_000;
    solo.match.foes[0]!.courage = 501;
    expect(courageMax).toBeGreaterThan(0);
    const first = tell(solo, { do: 'cheer', timing: 1 }, true);
    expect(first.beats[1]).toMatchObject({ words: { say: 'warms' }, cue: { ...GLAD, key: guestKey(0) } });
    const { solo: calm } = tell(first.solo, { do: 'guard', timing: 1 });
    expect(tell(calm, { do: 'cheer', timing: 1 }, true).beats[1]!.words).toMatchObject({ say: 'grade' });
  });

  it('only those who are awake hop along, and only for the best cheers', () => {
    const solo = begun();
    solo.match.lanes[0]!.team[2]!.resting = true;
    const glad = (timing: number) => cues(tell(solo, { do: 'cheer', timing }).beats.slice(0, 1)).slice(1);
    expect(glad(1)).toEqual([{ ...GLAD, key: solo.match.lanes[0]!.team[1]!.key }]);
    expect(glad(0.7)).toEqual([]);
  });

  it('whoever only listens hears the ribbons and what kind of wind it is', () => {
    const { beats, solo } = tell(begun(), { do: 'cheer', timing: 0.7 });
    expect(beats[1]!.ear).toMatchObject({ ear: 'courage', key: null, species: 'tinpostor' });
    expect(beats[2]!.ear).toEqual({ ear: 'wind', move: 'puff', element: 'cozy', to: 'dream' });
    const hug = tell(solo, { do: 'guard', timing: 0.7 }).beats;
    expect(hug[1]!.ear).toMatchObject({ ear: 'courage', species: 'snoozle' });
    const t = createTranslator('en');
    expect(heardOf(beats[2]!.ear!, t, [], content)).toBe('Hug the wind. This wind goes right to the heart.');
    expect(heardOf(hug[1]!.ear!, t, [], content)).toMatch(/^Dozibel: \d+% courage$/);
  });

  it.each(['en', 'es-MX'])('has words for everything in %s', (language) => {
    const t = createTranslator(language);
    const lines = (['nice', 'great', 'perfect'] as const).flatMap((grade) =>
      ([0, 1, 2] as const).flatMap((take) => [
        wordsOf({ say: 'grade', grade, take }, t, [], content).text,
        wordsOf({ say: 'hug', grade, take }, t, [], content).text,
      ]),
    );
    expect(new Set(lines).size).toBe(18);
    const last = QUILT.match!.foes.at(-1)!.speciesId;
    const comes = (species: string) => wordsOf({ say: 'comes', species }, t, [], content).text;
    expect(comes(last)).not.toBe(comes('snoozle').replace(/Dozibel/, content.speciesById.get(last)!.name));
  });

  it('never says a word about a wind that nobody has hugged', () => {
    const { solo } = tell(begun(), { do: 'cheer', timing: 0 });
    const { beats } = tell(solo, { do: 'guard', timing: 0 });
    expect(beats.filter(({ words }) => words)).toEqual([]);
    expect(beats.filter(({ sound }) => sound)).toEqual([]);
  });

  it('a special begins with the trick of the friend, and its sparks are used', () => {
    const solo = begun();
    solo.match.lanes[0]!.team[0]!.sparkle = 3;
    const { beats } = tell(solo, { do: 'special', timing: 1 });
    expect(times(beats).slice(0, 3)).toEqual([700, 930, 500]);
    expect(beats[0]).toMatchObject({
      sound: 'cheer-special',
      words: { say: 'trick', species: 'snoozle' },
      cue: [{ cue: 'trick', trick: trickOf('snoozle') }, GLAD, GLAD],
      view: { sparkle: 0 },
    });
    expect(beats[1]).toMatchObject({ cue: [{ cue: 'cheer', power: 1 }] });
  });

  it('a snack brings hearts, another friend steps on the rug', () => {
    const solo = begun();
    solo.match.lanes[0]!.team[0]!.courage = 1;
    const snack = tell(solo, { do: 'snack' });
    expect(times(snack.beats)[0]).toBe(900);
    expect(cues(snack.beats).map(({ cue }) => cue)).toEqual(['hearts', 'clip']);
    const swap = tell(begun(), { do: 'swap', to: 2 });
    expect(times(swap.beats)[0]).toBe(1000);
    expect(swap.beats[0]).toMatchObject({ sound: 'cheer-swap', view: { active: 2 } });
  });

  it('a guest that is moved sits down, goes, and the next one comes in', () => {
    const solo = begun();
    solo.match.foes[0]!.courage = 1;
    const { beats, solo: after } = tell(solo, { do: 'cheer', timing: 1 });
    expect(times(beats)).toEqual([930, 500, 1200, 1300, 1900]);
    expect(beats[2]).toMatchObject({ sound: 'foe-tired', view: { foe: 0, resting: ['guest-0'] } });
    expect(beats[3]).toMatchObject({ cue: { cue: 'leave', key: 'guest-0' }, view: { foe: 0 } });
    expect(beats[4]!.view.foe).toBe(1);
    expect(beats.at(-1)!.view).toEqual(viewOf(after.match, 0));
  });

  it('a friend that needs a break makes room for the next one', () => {
    const { solo } = tell(begun(), { do: 'cheer', timing: 0 });
    solo.match.lanes[0]!.team[0]!.courage = 1;
    const { beats, solo: after } = tell(solo, { do: 'guard', timing: 0 });
    expect(times(beats)).toEqual([930, 500, 1200, 1000]);
    expect(beats[2]).toMatchObject({ words: { say: 'break', species: 'snoozle' }, view: { active: 0 } });
    expect(beats[3]).toMatchObject({ words: { say: 'swap', species: 'fortling' }, view: { active: 1 } });
    expect(beats.at(-1)!.view).toEqual(viewOf(after.match, 0));
  });

  it.each([
    [PYJAMA, ['snoozle', 'fortling', 'plumpo'], 12, 0.9, 'match-won', 1],
    [QUILT, ['snoozle'], 2, 0, 'match-not-yet', 0],
  ])('a whole Cheer-Off ends as the rules know it: %#', (stage, friends, level, skill, sound, confetti) => {
    const all: Beat[] = [];
    let seen: View | null = null;
    const solo = playOut(begin(at(stage, friends, level), stage, content)!, skill, (before, events, after) => {
      const beats = beatsOf(before.match, events, after.match, 0, trickOf);
      all.push(...beats);
      seen = beats.at(-1)!.view;
      expect(seen).toEqual(viewOf(after.match, 0));
    });
    expect(seen).toEqual(viewOf(solo.match, 0));
    expect(all.filter((beat) => beat.sound === sound)).toHaveLength(1);
    expect(cues(all).filter(({ cue }) => cue === 'confetti')).toHaveLength(confetti);
  });

  it('at a table with others everybody only sees the own side, and the guest for all', () => {
    const side = begun().setup.lanes[0]!;
    const before = createMatch(
      { seed: 1, lanes: [side, { ...side, playerId: 'p2' }], foes: begun().setup.foes },
      content,
    );
    const cheer: MatchAction = { lane: 1, do: 'cheer', timing: 1 };
    const { match, events } = playMatch(before, cheer)!;
    const beats = beatsOf(before, events, match, 0, trickOf);
    expect(times(beats)).toEqual([500]);
    expect(cues(beats)).toEqual([]);
    expect(beats.at(-1)!.view).toEqual(viewOf(match, 0));
  });
});
