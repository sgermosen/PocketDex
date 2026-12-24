/** The one small language that quests, stages and festivals share. */
import { describe, expect, it } from 'vitest';
import type { Objective, QuestState } from '../src/index.ts';
import { BALANCE, questDone } from '../src/index.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';

describe('goals of quests and stages', () => {
  const state = (objective: Objective): QuestState => ({ id: 'x', objective, progress: 0, claimed: false });

  it('every kind moves by playing', () => {
    const kinds: Array<[Objective, (p: Play) => unknown]> = [
      [{ kind: 'walk', meters: 50 }, (p) => p.walk(60)],
      [
        {
          kind: 'purify',
          count: 1,
          element: 'play',
          mood: toy.speciesById.get('play')!.mood,
          rarity: 'common',
          realm: 'meadow',
        },
        (p) => p.help('play'),
      ],
      [{ kind: 'purify', count: 1, ring: 2, speciesId: 'comet' }, (p) => p.help('comet', { ring: 2 })],
      [{ kind: 'purify', count: 1, eventId: 'winter' }, (p) => p.help('snowflake')],
      [{ kind: 'discover', count: 1, realm: 'harbor' }, (p) => p.help('harbor-tune')],
      [{ kind: 'discover', count: 1 }, (p) => p.help('play')],
      [{ kind: 'softspot', count: 1 }, (p) => p.help('play')],
      [{ kind: 'ribbon', count: 1, seal: toy.speciesById.get('play')!.seal }, (p) => p.help('play')],
      [{ kind: 'feeling', count: 1, mood: toy.speciesById.get('play')!.mood }, (p) => p.help('play')],
      [
        { kind: 'well', count: 1 },
        (p) => {
          p.walk(BALANCE.well.firstWalkWellM);
          p.run({ type: 'well.open', at: { kind: 'walkby' } });
        },
      ],
      [
        { kind: 'feed', count: 1 },
        (p) => p.has('apple').run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' }),
      ],
      [
        { kind: 'hearts', count: 1 },
        (p) => {
          p.set((s) => void (s.creatures[s.buddy!]!.love = BALANCE.creature.hearts[1] - 1));
          p.walk(100);
        },
      ],
      [{ kind: 'levelup', count: 1 }, (p) => p.run({ type: 'creature.level', uid: p.state.buddy! })],
      [
        { kind: 'glowup', count: 1 },
        (p) => {
          const uid = p.friend('sprout', { love: BALANCE.creature.hearts[0] });
          p.set((s) => void (s.wallet.thread = 99));
          p.run({ type: 'creature.glowup', uid });
        },
      ],
      [
        { kind: 'hatch', count: 1 },
        (p) => {
          p.has('seed-small').run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
          p.walk(800);
          p.run({ type: 'pot.open', pot: 1 });
        },
      ],
      [
        { kind: 'match', count: 1 },
        (p) =>
          p.set((s) => void (s.realms['meadow']!.stage = 2)) &&
          p.run({ type: 'sys.match', stage: 'm-match' }) &&
          p.log.push({ type: 'match.result', stage: 'm-match', won: true }),
      ],
      [{ kind: 'together', count: 1 }, (p) => p.help('play') && p.run({ type: 'talk', speciesId: 'play' })],
    ];
    for (const [objective, play] of kinds) {
      const p = new Play().outside();
      p.set((s) => {
        s.quests.walk = [state(objective)];
        s.wallet = { buttons: 1000, thread: 1000 };
        s.realms['meadow'] = {
          unlocked: true,
          stage: 2,
          cleared: false,
          introSeen: true,
          stages: { 'm-match': { goals: [100, 0], bonus: [], cleared: false, stars: 0, bonusClaimed: false } },
        };
      });
      play(p);
      expect(questDone(p.state.quests.walk[0]!), JSON.stringify(objective)).toBe(true);
    }
  });

  it('do not move by something else', () => {
    for (const objective of [
      { kind: 'purify', count: 1, element: 'zap' },
      { kind: 'purify', count: 1, ring: 1 },
      { kind: 'purify', count: 1, rarity: 'rare' },
      { kind: 'purify', count: 1, eventId: 'winter' },
      { kind: 'discover', count: 1, realm: 'harbor' },
      { kind: 'glowup', count: 1 },
      { kind: 'match', count: 1 },
    ] as Objective[]) {
      const p = new Play().outside();
      p.set((s) => void (s.quests.walk = [state(objective)]));
      p.help('play');
      p.walk(200);
      expect(p.state.quests.walk[0]!.progress, JSON.stringify(objective)).toBe(0);
    }
  });
});
