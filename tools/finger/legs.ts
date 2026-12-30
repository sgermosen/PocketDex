/**
 * Real steps for Android's emulator. It has no step counter, like many tablets, so the app listens to the accelerometer there
 * (apps/mobile/src/services/shared/step-meter.ts). The console of the emulator can move that.
 */
import { readFileSync } from 'node:fs';
import type { Socket } from 'node:net';
import { connect } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const GRAVITY = 9.81;
/** An easy walk: two steps in a second. */
export const STEP_MS = 500;
/** Times in a second that the console is told a new place of the sensor. */
const HERTZ = 25;

/** What the sensor feels when the phone hangs upright in a hand that walks: up with each step, down between two. */
export const swing = (ms: number): number => GRAVITY * (1 + 0.4 * Math.sin((2 * Math.PI * ms) / STEP_MS));

export interface Legs {
  /** Steps since the beginning. */
  steps(): number;
  /** Walks until stand(). */
  walk(): void;
  stand(): Promise<void>;
  end(): void;
}

export async function legs(port = 5554): Promise<Legs> {
  const console_: Socket = connect(port, '127.0.0.1');
  // it answers OK to every line, and nobody has to read that
  console_.resume();
  await new Promise<void>((ready, no) => console_.once('connect', ready).once('error', no));
  console_.write(`auth ${readFileSync(join(homedir(), '.emulator_console_auth_token'), 'utf8').trim()}\r\n`);
  const feel = (up: number): void => void console_.write(`sensor set acceleration 0:${up.toFixed(3)}:0\r\n`);
  feel(GRAVITY);
  let done = 0;
  let since = 0;
  let timer: NodeJS.Timeout | undefined;
  const now = (): number => (since ? (Date.now() - since) / STEP_MS : 0);
  return {
    steps: () => Math.floor(done + now()),
    walk() {
      if (timer) return;
      since = Date.now();
      timer = setInterval(() => feel(swing(Date.now() - since)), 1000 / HERTZ);
    },
    async stand() {
      clearInterval(timer);
      timer = undefined;
      done += Math.floor(now());
      since = 0;
      feel(GRAVITY);
      await sleep(STEP_MS);
    },
    end() {
      clearInterval(timer);
      console_.end('quit\r\n');
    },
  };
}
