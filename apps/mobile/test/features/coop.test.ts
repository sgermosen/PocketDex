import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { content } from '@game/content';
import type { Match, MatchAction, MatchEvent, PartyMember, PlayerState, StageDef } from '@game/core';
import { createMatch, leaveLane, newPlayer, newStageProgress, playMatch, targetOf } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { guestKey, viewOf } from '../../src/features/match/beats.ts';
import { lower, newsOf, sunk } from '../../src/features/match/coop/behind.ts';
import { beside, keyOf, onRugs, seated } from '../../src/features/match/coop/people.ts';
import { refusalText } from '../../src/features/match/coop/refusal.ts';
import { cheerOffsFor, findStage, lineAfter, phaseOf, split, thanksOf } from '../../src/features/match/coop/room.ts';
import { CODE_LENGTH, PAD, SIGNS, signsOf } from '../../src/features/match/coop/signs.ts';

const NOW = Date.parse('2026-05-30T15:00:00Z');
const globe = content.realms[0]!;
const stageOf = (id: string): StageDef => globe.stages.find((one) => one.id === id)!;
const PYJAMA = stageOf('ch-04');
const QUILT = stageOf('ch-12');
const [t, es] = [createTranslator('en'), createTranslator('es')];

/** Stands in front of this stage; everything before it is cleared. ready = only its Cheer-Off is missing. */
function at(stage: StageDef, ready = true): PlayerState {
  const player = newPlayer(content, { id: 'p1', now: NOW, guest: true });
  const index = globe.stages.indexOf(stage);
  const done = (def: StageDef, goals: number[], cleared: boolean) => ({
    ...newStageProgress(def.goals.length, def.bonus?.length ?? 0),
    goals,
    cleared,
  });
  const match = stage.goals.findIndex(({ kind }) => kind === 'match');
  const stages = Object.fromEntries(
    globe.stages.slice(0, index).map((def) => [def.id, done(def, def.goals.map(targetOf), true)]),
  );
  stages[stage.id] = done(
    stage,
    stage.goals.map((goal, i) => (ready && i < match ? targetOf(goal) : 0)),
    false,
  );
  player.realms[globe.id] = { ...player.realms[globe.id]!, unlocked: true, stage: index, stages };
  return player;
}
/** Two or more lanes with one or three friends each. */
function table(lanes: number, speciesIds = ['fortling', 'plumpo', 'snoozle'], level = 9): Match {
  const team = speciesIds.map((speciesId) => ({ uid: `u-${speciesId}`, speciesId, level, hearts: 0 }));
  return createMatch(
    {
      seed: 7,
      foes: PYJAMA.match!.foes,
      lanes: Array.from({ length: lanes }, (_, i) => ({ playerId: `p${i + 1}`, name: `P${i + 1}`, snacks: 0, team })),
    },
    content,
  );
}
const act = (match: Match, lane: number, move: 'cheer' | 'guard') => {
  const next = playMatch(match, { do: move, lane, timing: 1 } as MatchAction);
  if (!next) throw new Error(`lane ${lane} cannot ${move}`);
  return next;
};
const cheer = (match: Match, lane: number) => act(match, lane, 'cheer');

describe('the four signs', () => {
  it('has a picture for every sign of the server and no picture twice', () => {
    const server = readFileSync(fileURLToPath(new URL('../../../server/src/lib/codes.ts', import.meta.url)), 'utf8');
    const alphabet = /const ALPHABET = '([A-Z0-9]+)'/.exec(server)![1]!;
    expect(PAD.join('')).toBe(alphabet);
    expect(PAD).toHaveLength(28);
    expect(new Set(PAD.map((sign) => SIGNS[sign])).size).toBe(28);
  });
  it('has a different word for every picture, in both languages', () => {
    for (const say of [t, es]) expect(new Set(PAD.map((sign) => say(`together.sign.${sign}`))).size).toBe(28);
  });
  it('reads a code', () => {
    expect(signsOf('b7kz')).toEqual(['B', '7', 'K', 'Z']);
    expect(signsOf('B7KZ')).toHaveLength(CODE_LENGTH);
  });
});

describe('what this phone shows', () => {
  const inside = { status: 'signedIn' as const, problem: null };
  const room = { stage: 'ch-04', ready: [], lane: 0, match: null, events: [], result: null };
  const match = { ...room, match: table(2) };
  const phase = (party: object, showing: 'nothing' | 'runs' | 'over' = 'nothing', session: object = inside) =>
    phaseOf(session as typeof inside, party as Parameters<typeof phaseOf>[1], showing);

  it('goes from the door over the table to the last card', () => {
    expect(phase({ code: null, coop: null }, 'nothing', { status: 'guest', problem: null })).toBe('guest');
    for (const problem of ['expired', 'suspended'])
      expect(phase({ code: 'B7KZ', coop: null }, 'nothing', { ...inside, problem })).toBe('guest');
    expect(phase({ code: null, coop: null })).toBe('door');
    expect(phase({ code: 'B7KZ', coop: null })).toBe('table');
    expect(phase({ code: 'B7KZ', coop: room })).toBe('table');
    expect(phase({ code: 'B7KZ', coop: match })).toBe('play');
    expect(phase({ code: 'B7KZ', coop: match }, 'over')).toBe('end');
  });
  it('lets somebody read the last card, although the host has opened the next one', () => {
    expect(phase({ code: 'B7KZ', coop: room }, 'over')).toBe('end');
  });
  it('is silent about a blink without a line, then looks, then lets go', () => {
    expect([0, 1_900, 2_000, 9_900, 10_000].map(lineAfter)).toEqual(['open', 'open', 'looking', 'looking', 'away']);
  });
  it('says every refusal in the words of a table, and an unknown one too', () => {
    expect(refusalText(t, 'code')).toBe(t('together.problem.code'));
    expect(refusalText(t, 'teapot')).toBe(t('common.network.problem'));
  });
});

describe('what a host can choose', () => {
  const ids = (player: PlayerState, wished?: string) => cheerOffsFor(player, content, wished).map(({ def }) => def.id);
  it('has nothing before the first Cheer-Off is open', () => {
    expect(ids(at(stageOf('ch-01')))).toEqual([]);
    expect(ids(at(PYJAMA, false))).toEqual([]);
  });
  it('begins with the own open one, then the won ones', () => {
    expect(ids(at(PYJAMA))).toEqual(['ch-04']);
    const later = ids(at(QUILT));
    expect(later[0]).toBe('ch-12');
    expect(later.at(-1)).toBe('ch-04');
  });
  it('puts the postcard first that was touched, but never one that is still closed', () => {
    expect(ids(at(QUILT), 'ch-04')[0]).toBe('ch-04');
    expect(ids(at(PYJAMA), 'ch-12')).toEqual(['ch-04']);
  });
});

describe('everybody at the same time', () => {
  it('keeps the cheer of somebody else away from the own beats', () => {
    const before = table(2);
    const { match, events } = cheer(before, 1);
    const { show, aside } = split(events, 0);
    expect(show).toEqual([]);
    expect(aside.length).toBe(events.length);
    const news = newsOf(before, events, match, 0, content, false);
    expect(news).toMatchObject({ beats: [], cheered: [1], moved: false, jump: false });
  });
  it('plays the own cheer as if nobody else were there', () => {
    const before = table(2);
    const { match, events } = cheer(before, 0);
    const news = newsOf(before, events, match, 0, content, false);
    expect(news.beats.length).toBeGreaterThan(0);
    expect(news.cheered).toEqual([]);
  });
  it('opens a ring again when somebody else has moved the guest, and says so to nobody who moved it', () => {
    let match = table(2, undefined, 40);
    for (let step = 0; step < 60 && match.status === 'running'; step++) {
      const before = match;
      const next = cheer(before, 1);
      if (next.events.some((one: MatchEvent) => one.type === 'foe.next' || one.type === 'end')) {
        expect(newsOf(before, next.events, next.match, 0, content, false)).toMatchObject({ moved: true });
        expect(newsOf(before, next.events, next.match, 1, content, false)).toMatchObject({ moved: false });
        return;
      }
      match = next.match;
      if (match.lanes[1]!.phase !== 'choose') match = act(match, 1, 'guard').match;
    }
    throw new Error('nobody has moved the guest');
  });
  it('jumps to the newest picture after a tunnel, and shows nothing twice', () => {
    const before = table(2);
    const one = cheer(before, 1).match;
    const two = { ...one, log: one.log + 1 };
    expect(newsOf(before, [], two, 0, content, false).jump).toBe(true);
    expect(newsOf(one, [], structuredClone(one), 0, content, false)).toMatchObject({ jump: false, beats: [] });
  });
  it('goes on when somebody gets up', () => {
    const before = table(3);
    const { match, events } = leaveLane(before, 2)!;
    expect(match.status).toBe('running');
    expect(newsOf(before, events, match, 0, content, false)).toMatchObject({ jump: false, moved: false });
  });
  it('never fills a ribbon again with an older beat', () => {
    const before = table(2);
    const old = viewOf(before, 0);
    const { match } = cheer(before, 1);
    const low = lower({}, match);
    const key = guestKey(match.foes[0]!.key);
    const share = match.foes[0]!.courage / match.foes[0]!.courageMax;
    expect(share).toBeLessThan(1);
    expect(sunk(old, low).courage[key]).toBe(share);
    expect(sunk({ ...old, courage: { ...old.courage, [key]: 0 } }, low).courage[key]).toBe(0);
  });
});

describe('who is there', () => {
  it('gives everybody the own chair at the same place', () => {
    const people = ['a', 'b', 'c'].map((playerId) => ({ playerId }) as PartyMember);
    expect(seated(people, 'b').map((one) => one.playerId)).toEqual(['b', 'a', 'c']);
    expect(seated(people, null)).toEqual(people);
  });
  it('names the friends of others by their kind in the language of this phone, and tells the same friends apart', () => {
    const match = table(3);
    match.lanes[1]!.team[0]!.name = 'Sock';
    const others = beside(match, 0, content);
    expect(others.map(({ friend }) => friend.name)).toEqual(
      ['fortling', 'fortling'].map((id) => content.speciesById.get(id)!.name),
    );
    const keys = onRugs(undefined, others).map((one) => one.key);
    expect(new Set(keys).size).toBe(2);
    expect(keys[0]).toBe(keyOf('p2', match.lanes[1]!.team[0]!.key));
  });
});

describe('what it has brought', () => {
  const here = (def: StageDef) => findStage(def.id, content)!;
  const with_ = (player: PlayerState, change: (copy: PlayerState) => void): PlayerState => {
    const copy = structuredClone(player);
    change(copy);
    return copy;
  };
  const progress = (player: PlayerState, def: StageDef) => player.realms[globe.id]!.stages[def.id]!;
  it('says nothing until the new player is there', () => {
    const player = at(PYJAMA);
    expect(thanksOf(player, structuredClone(player), here(PYJAMA))).toBeNull();
  });
  it('knows a cleared stage, a step on the way, and somebody who has helped', () => {
    const player = at(PYJAMA);
    const cleared = with_(player, (p) => {
      progress(p, PYJAMA).cleared = true;
    });
    expect(thanksOf(player, cleared, here(PYJAMA))).toEqual({ kind: 'stage' });
    const goal = PYJAMA.goals.findIndex(({ kind }) => kind === 'match');
    const step = with_(player, (p) => {
      progress(p, PYJAMA).goals[goal] = 1;
    });
    expect(thanksOf(player, step, here(PYJAMA))).toEqual({ kind: 'step' });
    const helped = with_(player, (p) => {
      p.stats.together++;
      p.wallet.buttons += 30;
    });
    expect(thanksOf(player, helped, here(PYJAMA))).toEqual({ kind: 'helped', buttons: 30 });
  });
});
