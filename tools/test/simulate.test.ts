import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { HabitId } from '../../packages/content/test/family/index.ts';
import { HABITS, LONG_ROADS } from '../../packages/content/test/family/index.ts';
import type { Played } from '../simulate/family-worker.ts';
import { play } from '../simulate/family-worker.ts';
import { longestStage, mostTries, quantile } from '../simulate/numbers.ts';
import { lonely, nothingNew, quietRow, weeksWithoutPage } from '../simulate/quiet.ts';
import { table } from '../simulate/table.ts';
import type { Report } from '../simulate/targets.ts';
import { targets } from '../simulate/targets.ts';

type Diary = Played['diary'];

/** Ten outings in 30 days, exactly as the design wants them. */
const child = (habit: string, number: number): Played => ({
  habit,
  number,
  level: 12,
  diary: {
    outings: Array.from({ length: 10 }, (_, i) => ({
      day: 1 + i * 3,
      meters: 1200,
      minutes: 25,
      helped: 6,
      newPages: 2,
      kind: 'walk' as const,
    })),
    firstGlowUp: 2,
    stages: {},
    quests: {},
    globes: { one: 22, two: 50 },
    tries: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 2 },
    won: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1 },
    earned: Array.from({ length: 31 }, () => 100),
    upkeep: Array.from({ length: 31 }, () => 80),
    wishes: [],
    pages: Array.from({ length: 31 }, (_, day) => Math.min(60, day * 2 + 3)),
    strength: { 10: 100, 20: 150, 30: 200 },
    refused: {},
  },
});

function report(
  changes: Partial<Record<HabitId | 'roads', (d: Diary) => void>> = {},
  other: Partial<Report> = {},
): Report {
  const group = (habit: string, change?: (d: Diary) => void): Played[] =>
    [0, 1, 2, 3].map((n) => {
      const c = child(habit, n);
      change?.(c.diary);
      return c;
    });
  const families = HABITS.flatMap((h) => group(h.id, changes[h.id]));
  return {
    families,
    twins: families,
    roads: LONG_ROADS.flatMap((h) => group(h.id, changes.roads)),
    days: 30,
    globes: ['one', 'two'],
    lostPages: [],
    ...other,
  };
}
const missed = (r: Report): string[] => targets(r).flatMap((t) => (t.met ? [] : [t.measure]));
const LITTLE = 'A four-year-old, Cheer-Offs won at the first try';
const WALL = 'No wall on the way: outings for a stage, tries for a guest';
const helped = (n: number) => (d: Diary) => void d.outings.forEach((o) => (o.helped = n));

describe('the targets of the simulator', () => {
  it('are thirteen, and met by families as the design wants them', () => {
    expect(targets(report()).filter((t) => !t.met)).toEqual([]);
    expect(targets(report())).toHaveLength(13);
  });

  it.each<[string, Report]>([
    ['Creatures per 25-minute outing of 1.2 km', report({ three: helped(4), pass: helped(4), rides: helped(4) })],
    ['New album pages in week 1', report({ three: (d) => void (d.pages[7] = 30) })],
    ['Days for globe 1, three outings a week', report({ three: (d) => void (d.globes['one'] = 40) })],
    ['Days for globe 1, three outings a week', report({ three: (d) => void delete d.globes['one'] })],
    ['First Glow-Up', report({ three: (d) => void (d.firstGlowUp = 5) })],
    ['First Glow-Up', report({ three: (d) => void (d.firstGlowUp = null) })],
    ['Buttons left after a typical week', report({ three: (d) => void d.upkeep.fill(99) })],
    ['Buttons left after a typical week', report({ three: (d) => void d.upkeep.fill(40) })],
    ['Cheer-Offs won at the first try', report({ three: (d) => void (d.tries = { a: 3, b: 2, c: 1 }) })],
    ['Cheer-Offs won at the first try', report({ three: (d) => void (d.won = {}) })],
    ['Gentle mode, days for globe 1', report({ gentle: (d) => void (d.globes['one'] = 30) })],
    ['Gentle mode, days for globe 1', report({ gentle: (d) => void delete d.globes['one'] })],
    [LITTLE, report({ little: (d) => void (d.tries = { a: 3, b: 2, c: 1 }) })],
    [LITTLE, report({ little: (d) => void (d.tries['h'] = 4) })],
    ['A free player finishes all 2 globes', report({ roads: (d) => void delete d.globes['two'] })],
    [WALL, report({ roads: (d) => void (d.stages = { a: 1, b: 5, c: 6 }) })],
    [WALL, report({ roads: (d) => void (d.tries['h'] = 6) })],
    ['Album pages that need money', report({}, { lostPages: ['somebody'] })],
    ['Paying family after 30 days, encounters: same days and weather', report({ 'rainy-rides': helped(7) })],
    ['Paying family after 30 days, team: same days, dry weather', report({ pass: (d) => void (d.strength[30] = 220) })],
  ])('%s: a miss is seen, and only this one', (measure, broken) => {
    expect(missed(broken)).toEqual([measure]);
  });

  it('do not look at the first week for the buttons, and count weeks as a whole', () => {
    const spendsEarly = report({ three: (d) => void d.upkeep.fill(500, 0, 8) });
    const spendsLate = report({ three: (d) => void d.upkeep.fill(500, 29) });
    expect([...missed(spendsEarly), ...missed(spendsLate)]).toEqual([]);
  });
});

describe('what a median hides', () => {
  const diary = (change: (d: Diary) => void = () => {}): Diary => {
    const { diary: d } = child('three', 0);
    change(d);
    return d;
  };

  it('is nothing for a family as the design wants it', () => {
    expect([lonely, nothingNew, weeksWithoutPage].map((count) => count(diary()))).toEqual([0, 0, 0]);
    expect(quietRow([child('three', 0)])).toEqual(['nobody', 'nobody', 'nobody', '6']);
  });

  it('is an outing in which nobody was helped', () => {
    const alone = child('three', 1);
    alone.diary.outings[4]!.helped = 0;
    expect(lonely(alone.diary)).toBe(1);
    expect(quietRow([child('three', 0), alone])[0]).toBe('1 of 2, once');
    // whoever only says good night to a freed guardian was not on an outing
    expect(lonely(diary((d) => Object.assign(d.outings[4]!, { helped: 0, kind: 'visit' })))).toBe(0);
  });

  it('is a day of the first week without a page, a stage or a quest', () => {
    const second = (d: Diary) => void (d.outings[1]!.newPages = 0);
    expect(nothingNew(diary(second))).toBe(1);
    for (const reached of ['stages', 'quests'] as const) {
      const steps = (d: Diary): void => {
        second(d);
        d[reached]['one'] = 2;
      };
      expect(nothingNew(diary(steps))).toBe(0);
    }
    expect(nothingNew(diary((d) => void (d.outings[4]!.newPages = 0)))).toBe(0);
  });

  it('is a whole week that leaves the album as it was, and a week that was not played is none', () => {
    expect(weeksWithoutPage(diary((d) => d.pages.fill(17, 7, 15)))).toBe(1);
    expect(weeksWithoutPage(diary((d) => d.pages.fill(0)))).toBe(4);
  });
});

describe('the simulator', () => {
  it('plays the same family twice in the same way', () => {
    const job = { habit: HABITS[0], number: 3, days: 6 };
    const [first] = play(job);
    expect(first!.diary.outings.length).toBeGreaterThan(1);
    expect(play(job)).toEqual([first]);
  });

  it('knows its numbers', () => {
    expect(quantile([4, 1, 3, 2], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3], 1)).toBe(3);
    expect(quantile([], 0.5)).toBeNaN();
    expect(quantile([1, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY], 0.5)).toBe(Number.POSITIVE_INFINITY);
  });

  it('knows the stage that keeps the middle child longest, and the guest that somebody asked most often', () => {
    const slow = child('road-little', 1);
    const quick = child('road-little', 2);
    slow.diary.stages = { one: 2, two: 9, three: 10 };
    quick.diary.stages = { one: 4, two: 5, three: 7 };
    slow.diary.tries = { one: 4 };
    expect(longestStage([slow, quick])).toEqual({ stage: 'two', value: 4 });
    expect(mostTries([slow, quick])).toEqual({ stage: 'one', value: 4 });
    expect([longestStage([]), mostTries([])]).toEqual(Array(2).fill({ stage: '-', value: 0 }));
  });

  it('writes a table that people can read', () => {
    expect(
      table(
        ['Who', 'How many'],
        [
          ['Mira', '3'],
          ['Somebody else', '12'],
        ],
      ).split('\n'),
    ).toEqual(['Who            How many', '-------------  --------', 'Mira           3', 'Somebody else  12']);
  });

  const cli = fileURLToPath(new URL('../simulate.ts', import.meta.url));
  const run = (...options: string[]) => spawnSync(process.execPath, [cli, ...options], { encoding: 'utf8' });

  it.each([
    [['--families=many'], '--families must be a whole number from 1'],
    [['--days', '7'], '--days must be a whole number from 30'],
    [['--globe', 'atlantis'], '"atlantis" is not in the game. There are: cozy-hollow, backyard-wilds'],
    [['--festival', 'easter'], '"easter" is not in the game. There are: home-lights'],
    [['--speed', '9'], "Unknown option '--speed'"],
  ])('refuses %j', (options, why) => {
    const { status, stderr } = run(...options);
    expect(status).toBe(1);
    expect(stderr).toContain(why);
  });

  it('tells a content author how long a globe takes, stage by stage', () => {
    const { status, stdout } = run('--globe=cozy-hollow', '--families=1', '--threads=1');
    for (const words of ['Cozy Hollow: 1 children', 'ch-06', 'walk 1500 m, purify 3', 'Finished by 1 of 1 children'])
      expect(stdout).toContain(words);
    expect(status).toBe(0);
  }, 60_000);

  it('tells a content author how a festival goes', () => {
    const { status, stdout } = run('--festival', 'home-lights', '--families', '2', '--threads', '1');
    expect(stdout).toContain(
      'Festival of Home Lights: 2 children with three outings a week, new on 2026-12-15, 24 days',
    );
    for (const word of ['hl-1', 'walk 800 m', 'hl-5', 'purify 5 festival', 'The whole path takes'])
      expect(stdout).toContain(word);
    expect(status).toBe(stdout.includes('Finishable in 3 walks') ? 0 : 1);
  }, 60_000);
});

describe('the workflow that plays it on GitHub', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/balance.yml', import.meta.url), 'utf8');
  /** The last step as GitHub runs it: `bash -e`, with a program in the place of npm that ends with this number. */
  function lastStep(ends: number): { status: number | null; summary: string } {
    const dir = mkdtempSync(join(tmpdir(), 'balance-'));
    try {
      const script = workflow.slice(workflow.lastIndexOf('run: |') + 'run: |'.length).replaceAll(/^ {10}/gm, '');
      const [npm, step, summary] = ['npm', 'step.sh', 'summary.md'].map((name) => join(dir, name)) as [
        string,
        string,
        string,
      ];
      writeFileSync(npm, `#!/bin/sh\necho "$@: all targets"\nexit ${ends}\n`);
      chmodSync(npm, 0o755);
      writeFileSync(step, script);
      const env = { ...process.env, PATH: `${dir}:${process.env['PATH']}`, GITHUB_STEP_SUMMARY: summary };
      const { status } = spawnSync('bash', ['-e', step], { env });
      return { status, summary: readFileSync(summary, 'utf8') };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it.each([0, 1])('ends as the run ends (%i), and the summary shows the whole table either way', (ends) => {
    expect(lastStep(ends)).toEqual({
      status: ends,
      summary: '```\nrun --silent simulate: all targets\n```\n',
    });
  });

  it('starts when a rule, a number, the content, a model family or the simulator changes', () => {
    const watched = ['packages/core/src/**', 'packages/content/src/**', 'packages/content/test/family/**'];
    for (const path of [...watched, 'tools/simulate.ts', 'tools/simulate/**'])
      expect(workflow).toContain(`- ${path}\n`);
  });
});
