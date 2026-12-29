import { content } from '@game/content';
import type { AgeBand, PlayerState, QuestState } from '@game/core';
import { BALANCE, execute, fitObjective, newPlayer, targetOf } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Entry } from '../../src/features/quests/board.ts';
import { boardOf } from '../../src/features/quests/board.ts';

const NOON = Date.UTC(2026, 4, 30, 12);
const CONTEXT = { now: NOON, tz: 0, content };

/** Somebody who has just begun, with the board that hangs there after the first command. */
function beginner(ageBand: AgeBand = 'adult'): PlayerState {
  const fresh = newPlayer(content, { id: 'p1', now: NOON, guest: true, profile: { ageBand } });
  const begun = execute(fresh, { type: 'flag', key: 'ui:test', value: 1 }, CONTEXT);
  if (!begun.ok) throw new Error(begun.message);
  return begun.state;
}
const quest = (id: string, more: Partial<QuestState> = {}): QuestState => ({
  id,
  objective: content.questById.get(id)!.objective,
  progress: 0,
  claimed: false,
  ...more,
});
/** The same player in front of this board. */
const facing = (walk: QuestState[], more: Partial<PlayerState['quests']> = {}): PlayerState => {
  const player = beginner();
  return { ...player, quests: { ...player.quests, walk, ...more } };
};
const ids = (entries: Entry[]): string[] => entries.map((entry) => entry.quest.id);
const looks = (entries: Entry[]): string[] => entries.map((entry) => entry.look);

describe('the board with the quests that wait', () => {
  it('has three for everybody, one for two and one for the family from the very beginning', () => {
    const board = boardOf(beginner(), content);
    expect(board.own.map((entry) => entry.quest.tier)).toEqual(['walk', 'purify', 'care']);
    expect(board.pair.map((entry) => entry.quest.tier)).toEqual(['together']);
    expect(board.family.map((entry) => entry.quest.tier)).toEqual(['family']);
    for (const entry of [...board.own, ...board.pair])
      expect(entry).toMatchObject({ have: 0, look: 'open', swap: true });
    expect(board).toMatchObject({ stitches: 0, next: null, finished: false });
  });

  it('knows what is open, what rings and what was collected, and keeps all of them in their places', () => {
    const board = boardOf(
      facing([
        quest('walk-two-wells', { progress: 2, claimed: true }),
        quest('clear-three', { progress: 1 }),
        quest('care-feed-three', { progress: 4 }),
        quest('together-once', { progress: 1 }),
      ]),
      content,
    );
    expect(ids(board.own)).toEqual(['walk-two-wells', 'clear-three', 'care-feed-three']);
    expect(looks(board.own)).toEqual(['done', 'open', 'ringing']);
    expect(board.own.map(({ have, need }) => [have, need])).toEqual([
      [2, 2],
      [1, 3],
      [3, 3],
    ]);
    // the first one that rings, from top to bottom
    expect(board.next?.quest.id).toBe('care-feed-three');
    expect(looks(board.pair)).toEqual(['ringing']);
    expect(board.finished).toBe(false);
  });

  it('counts for the family what everybody has done, and never says who', () => {
    const family = (more: Partial<QuestState>) =>
      boardOf(facing([], { family: [quest('family-ten-hellos', more)] }), content).family[0];
    expect(family({ progress: 4 })).toMatchObject({ have: 4, need: 20, look: 'open', swap: false });
    expect(family({ progress: 4, others: 9 })).toMatchObject({ have: 13, need: 20, look: 'open' });
    expect(family({ progress: 4, others: 99 })).toMatchObject({ have: 20, need: 20, look: 'ringing' });
    expect(family({ progress: 4, others: 99, claimed: true })).toMatchObject({ look: 'done' });
  });

  it('offers something else only for what is open, and only as often as the rules allow', () => {
    const player = facing([quest('walk-two-wells'), quest('clear-three', { progress: 3 })]);
    const swaps = (used: number) =>
      boardOf({ ...player, day: { ...player.day, uses: { 'quest.swap': used } } }, content).own.map(({ swap }) => swap);
    expect(swaps(0)).toEqual([true, false]);
    expect(swaps(BALANCE.limits.questSwapsPerDay - 1)).toEqual([true, false]);
    expect(swaps(BALANCE.limits.questSwapsPerDay)).toEqual([false, false]);
  });

  it('says exactly what the rules will do', () => {
    const player = facing([
      quest('walk-two-wells', { progress: 2, claimed: true }),
      quest('clear-three', { progress: 3 }),
      quest('care-feed-three', { progress: 1 }),
    ]);
    for (const { quest, look, swap } of boardOf(player, content).own) {
      expect(execute(player, { type: 'quest.claim', id: quest.id }, CONTEXT).ok, `claim ${quest.id}`).toBe(
        look === 'ringing',
      );
      expect(execute(player, { type: 'quest.swap', id: quest.id }, CONTEXT).ok, `swap ${quest.id}`).toBe(swap);
    }
  });

  it('leaves out what this version of the app has no words for', () => {
    const future: QuestState = {
      id: 'from-the-future',
      objective: { kind: 'walk', meters: 5 },
      progress: 9,
      claimed: false,
    };
    const board = boardOf(facing([future, quest('clear-three')], { family: [future] }), content);
    expect(ids(board.own)).toEqual(['clear-three']);
    expect(board.family).toEqual([]);
    expect(board.next).toBeNull();
  });

  it('is finished when everything for this walk was collected, whatever the family still does', () => {
    const collected = ['walk-two-wells', 'clear-three', 'care-feed-three', 'together-once'].map((id) =>
      quest(id, { progress: 9, claimed: true }),
    );
    expect(boardOf(facing(collected), content).finished).toBe(true);
    expect(boardOf(facing(collected.slice(1).concat(quest('walk-two-wells', { progress: 2 }))), content).finished).toBe(
      false,
    );
    expect(boardOf(facing([]), content).finished).toBe(false);
  });

  it('fits the way to the legs of the one who walks', () => {
    const { objective } = content.questById.get('walk-long-way-home')!;
    const need = (ageBand: AgeBand) =>
      boardOf(facing([quest('walk-long-way-home', { objective: fitObjective(objective, ageBand) })]), content).own[0]!
        .need;
    expect(need('little')).toBeLessThan(need('kid'));
    expect(need('kid')).toBeLessThan(need('adult'));
    expect(need('tween')).toBe(targetOf(objective));
  });
});
