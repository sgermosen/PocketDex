import { content } from '@game/content';
import type { PlayerState, RealmDef } from '@game/core';
import { execute, newPlayer } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { StoryRef } from '../../src/state/stories.ts';
import { guardianIsFree, markerOf, placeOf, storyOf, untoldStory } from '../../src/state/stories.ts';

const NOW = Date.UTC(2026, 4, 30, 15);
const [first, second] = content.realms as [RealmDef, RealmDef];
const newcomer = newPlayer(content, { id: 'p1', now: NOW, guest: true });

/** A player who has finished this many stages of the first globe. */
function after(stages: number, flags: PlayerState['flags'] = {}): PlayerState {
  const progress = { ...newcomer.realms[first.id]!, stage: stages, cleared: stages === first.stages.length };
  return { ...newcomer, flags: { ...newcomer.flags, ...flags }, realms: { ...newcomer.realms, [first.id]: progress } };
}
/** The story is opened: the player remembers it, by the rules of the game. */
function told(player: PlayerState, ref: StoryRef): PlayerState {
  const marker = markerOf(ref, player, content);
  if (!marker) throw new Error('This story is remembered already');
  const result = execute(player, marker, { now: NOW, tz: 0, content });
  if (!result.ok) throw new Error(`${result.error}: ${result.message}`);
  return result.state;
}
const everyStory: StoryRef[] = content.realms.flatMap((realm) => [
  { beats: 'intro' as const, realm: realm.id },
  { beats: 'outro' as const, realm: realm.id },
  ...realm.stages.flatMap((stage) => [
    ...(stage.intro ? [{ beats: 'intro' as const, stage: stage.id }] : []),
    ...(stage.outro ? [{ beats: 'outro' as const, stage: stage.id }] : []),
  ]),
]);

describe('which bubbles belong to a story', () => {
  it('finds every story of the content', () => {
    expect(everyStory.length).toBeGreaterThan(150);
    for (const ref of everyStory) {
      const beats = storyOf(ref, content);
      expect(beats?.length, JSON.stringify(ref)).toBeGreaterThan(0);
      for (const { speaker } of beats ?? [])
        expect(
          ['wick', 'nana', 'hurry', 'rushling', 'narrator'].includes(speaker) || content.speciesById.has(speaker),
          speaker,
        ).toBe(true);
    }
    expect(storyOf({ beats: 'intro', realm: first.id }, content)).toBe(first.intro);
    expect(storyOf({ beats: 'outro', stage: 'ch-03' }, content)).toBe(first.stages[2]!.outro);
  });

  it('takes the stage when both are named', () => {
    expect(storyOf({ beats: 'outro', stage: 'ch-03', realm: second.id }, content)).toBe(first.stages[2]!.outro);
    expect(placeOf({ beats: 'outro', stage: 'ch-03', realm: second.id }, content)).toMatchObject({
      realm: { id: first.id },
      stage: { id: 'ch-03' },
      index: 2,
    });
  });

  it('knows that a stage may have nothing to tell, and that older content may ask for somebody else', () => {
    expect(storyOf({ beats: 'intro', stage: 'ch-05' }, content)).toBeNull();
    expect(storyOf({ beats: 'outro', stage: 'ch-05' }, content)).toBeNull();
    expect(storyOf({ beats: 'outro', stage: 'from-another-time' }, content)).toBeNull();
    expect(storyOf({ beats: 'intro', realm: 'from-another-time' }, content)).toBeNull();
    expect(storyOf({ beats: 'intro' }, content)).toBeNull();
  });
});

describe('the guardian behind the bubbles', () => {
  it('waits in the Mist until its own stage is over, in every globe', () => {
    for (const { id, stages } of content.realms) {
      const free = everyStory.filter((ref) => placeOf(ref, content)!.realm.id === id && guardianIsFree(ref, content));
      expect(free).toEqual([
        { beats: 'outro', realm: id },
        { beats: 'outro', stage: stages.at(-1)!.id },
      ]);
    }
    expect(guardianIsFree({ beats: 'outro', stage: 'from-another-time' }, content)).toBe(false);
  });
});

describe('what is remembered', () => {
  it('has a mark for each of the four kinds of stories', () => {
    expect(markerOf({ beats: 'intro', realm: first.id }, newcomer, content)).toEqual({
      type: 'realm.introSeen',
      realm: first.id,
    });
    const flag = (ref: StoryRef) => markerOf(ref, newcomer, content);
    expect(flag({ beats: 'outro', realm: first.id })).toEqual({
      type: 'flag',
      key: `seen:outro:${first.id}`,
      value: 1,
    });
    expect(flag({ beats: 'intro', stage: 'ch-04' })).toEqual({ type: 'flag', key: `seen:intro:${first.id}`, value: 4 });
    expect(flag({ beats: 'outro', stage: 'ch-04' })).toEqual({
      type: 'flag',
      key: `seen:outro:${first.id}:stages`,
      value: 4,
    });
  });

  it('is accepted by the rules, and asks only once', () => {
    for (const ref of everyStory) expect(markerOf(ref, told(newcomer, ref), content), JSON.stringify(ref)).toBeNull();
  });

  it('never goes back: whoever hears an old story again has still heard the newer one', () => {
    const player = told(newcomer, { beats: 'outro', stage: 'ch-09' });
    expect(markerOf({ beats: 'outro', stage: 'ch-03' }, player, content)).toBeNull();
    expect(markerOf({ beats: 'outro', stage: 'ch-12' }, player, content)).toMatchObject({ value: 12 });
    // how it begins and what happened then are two stories
    expect(markerOf({ beats: 'intro', stage: 'ch-02' }, player, content)).toMatchObject({ value: 2 });
  });

  it('is nothing for a story that does not exist, and for a globe that was never reached', () => {
    expect(markerOf({ beats: 'outro', stage: 'ch-05' }, newcomer, content)).toBeNull();
    const { [second.id]: _, ...realms } = newcomer.realms;
    expect(markerOf({ beats: 'intro', realm: second.id }, { ...newcomer, realms }, content)).toBeNull();
  });
});

describe('a story that was earned and never told', () => {
  it('is none before the first one has happened', () => {
    expect(untoldStory(newcomer, content)).toBeNull();
    expect(untoldStory(after(2), content)).toBeNull();
  });

  it('is the newest one, also when stages without a story came afterwards', () => {
    expect(untoldStory(after(3), content)).toEqual({ beats: 'outro', stage: 'ch-03' });
    expect(untoldStory(after(4), content)).toEqual({ beats: 'outro', stage: 'ch-04' });
    expect(untoldStory(after(5), content)).toEqual({ beats: 'outro', stage: 'ch-04' });
  });

  it('is told once', () => {
    const player = after(3);
    expect(untoldStory(told(player, untoldStory(player, content)!), content)).toBeNull();
    // the older one was left out and does not come back later
    const later = after(5);
    expect(untoldStory(told(later, untoldStory(later, content)!), content)).toBeNull();
  });

  it('is the end of the globe once it shines again, and after the end there is nothing more to tell', () => {
    const player = after(12, { [`seen:outro:${first.id}:stages`]: 9 });
    expect(untoldStory(player, content)).toEqual({ beats: 'outro', realm: first.id });
    expect(untoldStory(told(player, { beats: 'outro', realm: first.id }), content)).toBeNull();
  });

  it('belongs to the globe that is active', () => {
    const player = { ...after(12), realm: second.id };
    expect(untoldStory(player, content)).toBeNull();
    expect(untoldStory({ ...player, realm: 'from-another-time' }, content)).toBeNull();
  });
});
