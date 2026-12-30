import { content } from '@game/content';
import type { PlayerState, RealmDef, RealmId, StageDef, StageId, StageProgress } from '@game/core';
import { execute, newPlayer, newStageProgress, realmShare, targetOf } from '@game/core';
import { describe, expect, it } from 'vitest';
import { bigStep, cheersTogether, nextStep, waitingGuardian, wonMatch } from '../../src/features/saga/next-step.ts';
import { friendsBeside, STEP, stopsOf, untoldIn, wayThrough } from '../../src/features/saga/path.ts';
import { markerOf } from '../../src/state/stories.ts';

const NOW = Date.UTC(2026, 4, 30, 15);
const [first, second, third] = content.realms as [RealmDef, RealmDef, RealmDef];
const newcomer = newPlayer(content, { id: 'p1', now: NOW, guest: true });
const stage = (id: StageId): StageDef => content.realms.flatMap((r) => r.stages).find((one) => one.id === id)!;

const finished = (def: StageDef, stars: 1 | 2 | 3 = 1): StageProgress => ({
  ...newStageProgress(def.goals.length, def.bonus?.length ?? 0),
  goals: def.goals.map(targetOf),
  bonus: (def.bonus ?? []).map((goal, i) => (i < stars - 1 ? targetOf(goal) : 0)),
  cleared: true,
  stars,
});
/** So many stages are behind somebody in this globe, and everything before it is finished. */
function at(realm: RealmDef, behind: number, change: Record<StageId, Partial<StageProgress>> = {}): PlayerState {
  const realms: PlayerState['realms'] = {};
  for (const one of content.realms.filter(({ order }) => order <= realm.order)) {
    const done = one === realm ? behind : one.stages.length;
    const stages = Object.fromEntries(one.stages.slice(0, done).map((def) => [def.id, finished(def)]));
    if (one === realm)
      for (const [id, part] of Object.entries(change)) {
        const def = stage(id);
        stages[id] = { ...(stages[id] ?? newStageProgress(def.goals.length, def.bonus?.length ?? 0)), ...part };
      }
    realms[one.id] = { unlocked: true, stage: done, stages, cleared: done === one.stages.length, introSeen: true };
  }
  const next = content.realms.find(({ unlockAfter }) => unlockAfter === realm.id);
  if (next && behind === realm.stages.length)
    realms[next.id] = { unlocked: true, stage: 0, stages: {}, cleared: false, introSeen: false };
  return { ...newcomer, realm: realm.id, realms };
}
const goTo = (player: PlayerState, realm: RealmId): PlayerState => ({ ...player, realm });
const count = (player: PlayerState, realm: RealmDef) => {
  const states = stopsOf(player, realm).map(({ state }) => state);
  return (['done', 'here', 'near', 'mist'] as const).map((state) => states.filter((one) => one === state).length);
};

describe('the stops of a globe', () => {
  it('shows the first three to somebody who has just begun, and the Mist hides the rest', () => {
    expect(count(newcomer, first)).toEqual([0, 1, 2, 9]);
    expect(stopsOf(newcomer, first)[0]).toMatchObject({ state: 'here', stars: 0, present: false, y: 0 });
  });

  it('has the finished ones above and the end in sight', () => {
    expect(count(at(first, 5), first)).toEqual([5, 1, 2, 4]);
    expect(count(at(first, 10), first)).toEqual([10, 1, 1, 0]);
    expect(count(at(first, 12), first)).toEqual([12, 0, 0, 0]);
  });

  it('shows a globe that is awake while the family is in another one, and nothing of one that sleeps', () => {
    const player = at(first, 12);
    expect(count(player, second)).toEqual([0, 1, 2, 9]);
    expect(stopsOf(player, third)).toEqual([]);
    expect(stopsOf(newcomer, second)).toEqual([]);
  });

  it('tells of a present until it was fetched', () => {
    const present = (bonusClaimed: boolean) =>
      stopsOf(at(first, 5, { 'ch-02': { ...finished(stage('ch-02'), 3), bonusClaimed } }), first).map((s) => s.present);
    expect(present(false).indexOf(true)).toBe(1);
    expect(present(true)).not.toContain(true);
  });

  it('leaves one side free for the title of every stop, on the smallest phone too', () => {
    for (const { stage: def, x, y } of stopsOf(newcomer, first)) {
      expect(x, def.id).toBeGreaterThanOrEqual(0.2);
      expect(x, def.id).toBeLessThanOrEqual(0.8);
      expect(y % STEP).toBe(0);
      const last = def === first.stages.at(-1);
      if (last) expect(x).toBe(0.5);
      else expect(Math.max(x, 1 - x) * 320 - 36 - 24, def.id).toBeGreaterThan(150);
    }
  });

  it('reads and never writes', () => {
    const player = structuredClone(at(first, 5));
    const before = structuredClone(player);
    for (const realm of content.realms) {
      const stops = stopsOf(player, realm);
      untoldIn(player, content, stops);
      friendsBeside(player, content, realm, stops);
      bigStep(player, content, realm.id);
      for (const def of realm.stages) nextStep(player, content, realm, def);
    }
    expect(player).toEqual(before);
  });
});

describe('the way through them', () => {
  const legs = (d: string) => d.split('C').length - 1;

  it('is in two parts that meet at the stop that is on', () => {
    const stops = stopsOf(at(first, 5), first);
    const { walked, ahead } = wayThrough(stops, 390);
    expect(legs(walked)).toBe(5);
    // two that can be seen, and one more that runs into the Mist
    expect(legs(ahead)).toBe(3);
    const here = stops[5]!;
    expect(walked.endsWith(`${Math.round(here.x * 3900) / 10} ${here.y}`)).toBe(true);
    expect(ahead.startsWith(`M${Math.round(here.x * 3900) / 10} ${here.y}C`)).toBe(true);
  });

  it('has no walked part for a newcomer, and nothing ahead in a finished globe', () => {
    expect(wayThrough(stopsOf(newcomer, first)).walked).toBe('');
    expect(wayThrough(stopsOf(at(first, 12), first)).ahead).toBe('');
    expect(legs(wayThrough(stopsOf(at(first, 12), first)).walked)).toBe(11);
    expect(wayThrough([])).toEqual({ walked: '', ahead: '' });
  });
});

describe('friends beside the way', () => {
  it('are those who were helped, at most one between two stops, and nobody stands in the Mist', () => {
    const wild = content.wildByRealm.get(first.id)!;
    const met = (many: number, player = at(first, 5)): PlayerState => ({
      ...player,
      album: Object.fromEntries(wild.slice(0, many).map(({ id }) => [id, { seen: 1, purified: 1, prismatic: 0 }])),
    });
    const beside = (player: PlayerState) => friendsBeside(player, content, first, stopsOf(player, first));
    expect(beside(at(first, 5))).toEqual([]);
    expect(beside(met(2)).map(({ id }) => id)).toEqual(wild.slice(0, 2).map(({ id }) => id));
    expect(beside(met(30))).toHaveLength(7);
    expect(beside(met(30, at(first, 12)))).toHaveLength(11);
  });
});

describe('stories that wait on the way', () => {
  const untold = (player: PlayerState, realm = first) => [...untoldIn(player, content, stopsOf(player, realm))];
  const told = (player: PlayerState, beats: 'intro' | 'outro', id: StageId): PlayerState => {
    const result = execute(player, markerOf({ beats, stage: id }, player, content)!, { now: NOW, tz: 0, content });
    if (!result.ok) throw new Error(result.message);
    return result.state;
  };

  it('are the beginning of the stage that is on and the newest end', () => {
    // ch-03 and ch-04 have an end, ch-06 a beginning
    const player = at(first, 5);
    expect(untold(player)).toEqual(['ch-06', 'ch-04']);
    expect(untold(told(player, 'intro', 'ch-06'))).toEqual(['ch-04']);
    expect(untold(told(player, 'outro', 'ch-04'))).toEqual(['ch-06']);
  });

  it('are none where nothing is told', () => {
    expect(untold(at(first, 2))).toEqual([]);
  });
});

describe('the one big step of the journey', () => {
  it('begins with the story, then goes on with the stage', () => {
    expect(bigStep(newcomer, content, first.id)).toEqual({ to: 'story', story: { beats: 'intro', realm: first.id } });
    expect(bigStep(at(first, 0), content, first.id)).toEqual({ to: 'stage', stage: first.stages[0] });
    expect(bigStep(at(first, 5), content, first.id)).toEqual({ to: 'stage', stage: stage('ch-06') });
  });

  it('goes to the globe that somebody looks at', () => {
    const player = at(second, 0);
    expect(bigStep(player, content, first.id)).toEqual({ to: 'globe', realm: first });
    expect(bigStep(goTo(player, first.id), content, second.id)).toEqual({ to: 'globe', realm: second });
  });

  it('tells the end of a finished globe before it goes on to the next one', () => {
    const player = at(first, 12);
    expect(bigStep(player, content, first.id)).toEqual({ to: 'story', story: { beats: 'outro', realm: first.id } });
    const heard = { ...player, flags: { ...player.flags, [`seen:outro:${first.id}`]: 1 } };
    expect(bigStep(heard, content, first.id)).toEqual({ to: 'globe', realm: second });
  });

  it('leads from an old globe to the one where the journey goes on, not to the one after it', () => {
    const player = goTo(at(third, 3), first.id);
    const heard = { ...player, flags: { ...player.flags, [`seen:outro:${first.id}`]: 1 } };
    expect(bigStep(heard, content, first.id)).toEqual({ to: 'globe', realm: third });
  });

  it('is a walk when all eight shine', () => {
    const last = content.realms.at(-1)!;
    const player = at(last, last.stages.length);
    const heard = { ...player, flags: { ...player.flags, [`seen:outro:${last.id}`]: 1 } };
    expect(content.realms.every((realm) => realmShare(player, realm) === 1)).toBe(true);
    expect(bigStep(heard, content, last.id)).toEqual({ to: 'walk' });
  });
});

describe('the next step on a postcard', () => {
  const step = (player: PlayerState, id: StageId, realm = first) => nextStep(player, content, realm, stage(id));

  it('is the place of the first open goal', () => {
    expect(step(newcomer, 'ch-01')).toEqual({ step: 'walk' });
    // three treats, then a level
    expect(step(at(first, 4), 'ch-05')).toEqual({ step: 'garden' });
    expect(step(at(first, 7), 'ch-08')).toEqual({ step: 'garden' });
  });

  it('is the Cheer-Off as soon as everything before it is done', () => {
    expect(step(at(first, 3), 'ch-04')).toEqual({ step: 'walk' });
    const ready = at(first, 3, { 'ch-04': { goals: [2, 0] } });
    expect(step(ready, 'ch-04')).toEqual({ step: 'match' });
    expect(cheersTogether(ready, first, stage('ch-04'))).toBe(true);
    expect(cheersTogether(at(first, 3), first, stage('ch-04'))).toBe(false);
  });

  it('is a walk to the guardian who waits after its Cheer-Off', () => {
    const goals = [1200, 1, 0];
    const waiting: PlayerState = {
      ...at(first, 11, { 'ch-12': { goals } }),
      personal: [{ stageId: 'ch-12' } as PlayerState['personal'][number]],
    };
    expect(step(waiting, 'ch-12')).toEqual({ step: 'walk' });
    const p = waiting.realms[first.id]!.stages['ch-12']!;
    expect(waitingGuardian(stage('ch-12'), p)).toBe('quiltimoth');
    expect(waitingGuardian(stage('ch-12'), { ...p, goals: [1200, 1, 1] })).toBeNull();
    expect(waitingGuardian(stage('ch-04'), finished(stage('ch-04')))).toBeNull();
    // it is nowhere any more: then it may be cheered for once more, so that nobody is ever stuck
    expect(step({ ...waiting, personal: [] }, 'ch-12')).toEqual({ step: 'match' });
  });

  it('never leads to a Cheer-Off that the rules would refuse', () => {
    const player = at(first, 12);
    expect(step(player, 'ch-12')).toEqual({ step: 'walk' });
    expect(step(player, 'ch-04')).toEqual({ step: 'walk' });
    // helping others with it stays possible
    expect(cheersTogether(player, first, stage('ch-04'))).toBe(true);
    expect(wonMatch(stage('ch-01'), finished(stage('ch-01')))).toBe(false);
  });

  it('goes back to a finished stage for its open stars', () => {
    // ch-05: one more heart, then 800 metres
    expect(step(at(first, 6), 'ch-05')).toEqual({ step: 'garden' });
    expect(step(at(first, 6, { 'ch-05': { bonus: [1, 0], stars: 2 } }), 'ch-05')).toEqual({ step: 'walk' });
  });

  it('is the present, then nothing', () => {
    const three = (bonusClaimed: boolean) =>
      at(first, 6, { 'ch-05': { ...finished(stage('ch-05'), 3), bonusClaimed } });
    expect(step(three(false), 'ch-05')).toEqual({ step: 'present' });
    expect(step(three(true), 'ch-05')).toEqual({ step: 'done' });
    // the rules hand it out from any globe
    expect(step(goTo(three(false), second.id), 'ch-05')).toEqual({ step: 'present' });
  });

  it('is the stage that is on when somebody looks ahead', () => {
    expect(step(at(first, 3), 'ch-06')).toEqual({ step: 'earlier', stage: stage('ch-04') });
    expect(step(newcomer, 'ch-02')).toEqual({ step: 'earlier', stage: stage('ch-01') });
    // a globe that still sleeps: on is what wakes it up
    expect(step(at(first, 3), 'bw-01', second)).toEqual({ step: 'earlier', stage: stage('ch-04') });
  });

  it('is the way to its globe when the family is somewhere else', () => {
    const player = goTo(at(second, 2), first.id);
    expect(step(player, 'bw-03', second)).toEqual({ step: 'travel' });
    expect(step(player, 'bw-05', second)).toEqual({ step: 'earlier', stage: stage('bw-03') });
    expect(step(goTo(player, second.id), 'ch-05')).toEqual({ step: 'travel' });
  });
});
