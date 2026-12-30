/** Eyes and fingers on a phone that is connected with adb. The half that runs on the phone is Finger.java. */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import type { Vec2 } from '@game/core';
import { adb } from '../parade.mjs';
import type { Pane } from './reading.ts';

const SOURCE = fileURLToPath(new URL('Finger.java', import.meta.url));
const ON_THE_PHONE = '/data/local/tmp/finger.jar';

/** "sdk/platforms" and "sdk/build-tools" have a folder for each version. */
const newest = (folder: string): string =>
  join(
    folder,
    readdirSync(folder)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .at(-1)!,
  );

/** From Java to what a phone can run. */
function build(): string {
  const sdk = process.env.ANDROID_HOME;
  if (!sdk) throw new Error('Set ANDROID_HOME to the folder of the Android SDK');
  const work = mkdtempSync(join(tmpdir(), 'finger-'));
  const android = join(newest(join(sdk, 'platforms')), 'android.jar');
  execFileSync('javac', ['-cp', android, '-d', work, SOURCE], { stdio: 'inherit' });
  const jar = join(work, 'finger.jar');
  const d8 = join(newest(join(sdk, 'build-tools')), 'd8');
  execFileSync(d8, ['--lib', android, '--min-api', '26', '--output', jar, join(work, 'Finger.class')], {
    stdio: 'inherit',
  });
  return jar;
}

/** Points of one finger as the phone wants to have them. */
const line = (points: readonly Vec2[]): string => points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
export const order = (ms: number, lines: readonly (readonly Vec2[])[]): string =>
  `draw ${Math.round(ms)} ${lines.map(line).join(' / ')}`;

export interface Hand {
  look(): Promise<Pane[]>;
  /** Every line has a finger of its own, and all of them are on the glass from the beginning to the end. */
  draw(ms: number, ...lines: (readonly Vec2[])[]): Promise<void>;
  /** All looks so far, and how long they took together. A busy phone needs seconds for one. */
  readonly looks: { count: number; ms: number };
  end(): void;
}

/** A crash of Android itself is told to nobody but the log of the phone. */
function lastWords(): string {
  const tags = [
    'AndroidRuntime:V',
    'appproc:V',
    'libc:F',
    'DEBUG:V',
    'art:E',
    'UiAutomation:V',
    'UiAutomationConnection:V',
  ];
  const log = adb('logcat', '-d', '-s', ...tags, 'AccessibilityManagerService:V', 'lowmemorykiller:V', 'lmkd:V');
  return log.trim().split('\n').slice(-80).join('\n');
}

/** A phone that is still busy with itself may take the first one away before it has said a word. */
export async function hand(): Promise<Hand> {
  adb('push', build(), ON_THE_PHONE);
  for (let tries = 1; ; tries++) {
    try {
      return await grow();
    } catch (problem) {
      console.log(`  try ${tries}: ${(problem as Error).message}\n${lastWords()}`);
      if (tries === 3) throw problem;
    }
  }
}

async function grow(): Promise<Hand> {
  const there = spawn('adb', ['shell', '-T', `CLASSPATH=${ON_THE_PHONE} exec app_process /system/bin Finger`], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const waiting: { yes(answer: Record<string, unknown>): void; no(problem: Error): void }[] = [];
  createInterface({ input: there.stdout }).on('line', (said) => {
    // whatever else is written there is for the log
    if (!said.startsWith('{')) return console.log(`  finger: ${said}`);
    const answer = JSON.parse(said) as Record<string, unknown>;
    const next = waiting.shift();
    if (typeof answer.problem === 'string') next?.no(new Error(answer.problem));
    else next?.yes(answer);
  });
  there.on('exit', (code) => {
    for (const one of waiting.splice(0)) one.no(new Error(`The finger is gone (${code})`));
  });
  const answer = (): Promise<Record<string, unknown>> => new Promise((yes, no) => waiting.push({ yes, no }));
  const ask = (words: string): Promise<Record<string, unknown>> => {
    const soon = answer();
    there.stdin.write(`${words}\n`);
    return soon;
  };
  await answer();
  const looks = { count: 0, ms: 0 };
  return {
    looks,
    async look() {
      const start = Date.now();
      const { windows } = await ask('look');
      looks.count++;
      looks.ms += Date.now() - start;
      return windows as Pane[];
    },
    draw: async (ms, ...lines) => void (await ask(order(ms, lines))),
    end: () => there.stdin.end(),
  };
}
