/** The phone around the app: it opens and closes apps, has a button "back", and it is morning on it. */
import { execFileSync } from 'node:child_process';
import { adb, ask, install } from '../parade.mjs';
import type { Phone } from './body.ts';

/** Places without summer time, one for every hour of the day in which it can be morning somewhere. */
const PLACES: Record<number, string> = {
  [-10]: 'Pacific/Honolulu',
  [-9]: 'Pacific/Gambier',
  [-8]: 'Pacific/Pitcairn',
  [-7]: 'America/Phoenix',
  [-6]: 'America/Costa_Rica',
  [-5]: 'America/Bogota',
  [-4]: 'America/Puerto_Rico',
  [-3]: 'America/Sao_Paulo',
  [-2]: 'America/Noronha',
  [-1]: 'Atlantic/Cape_Verde',
  0: 'Africa/Abidjan',
  1: 'Africa/Lagos',
  2: 'Africa/Johannesburg',
  3: 'Africa/Nairobi',
  4: 'Asia/Dubai',
  5: 'Asia/Karachi',
  6: 'Asia/Dhaka',
  7: 'Asia/Bangkok',
  8: 'Asia/Singapore',
  9: 'Asia/Tokyo',
  10: 'Australia/Brisbane',
  11: 'Pacific/Guadalcanal',
  12: 'Pacific/Tarawa',
  13: 'Pacific/Tongatapu',
};
const MORNING = 10;
/** A place where it is between ten and eleven now. The globe sleeps at night, and nobody asks for a walk when the sun goes down. */
export function wakingPlace(now: Date): string {
  const hours = MORNING - now.getUTCHours();
  return PLACES[hours < -10 ? hours + 24 : hours]!;
}

export interface RealPhone extends Phone {
  /** Copies of models that the 3D engine has made in the cache. The app throws them away after ten minutes (services/phone/leftovers.ts). */
  copies(): { all: number; old: number };
}

/** A third of the points of the phone in each direction. The pictures of the parade are the ones to judge by, here everything has to be quick. */
const TINY = { size: '360x800', density: '140' };

/** An emulator draws on the processor and translates every instruction, so a screen can take a minute. */
const PATIENCE_MS = 150_000;

const PAUSE_MS = 2_000;
const pause = (): unknown => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE_MS);
/** A phone that has just been switched on hangs up now and then, and always when somebody asks for more rights. */
function isThere(tries: number): boolean {
  for (; ask('echo here') !== 'here'; tries--) {
    if (tries <= 0) return false;
    pause();
  }
  return true;
}
function answers(): void {
  if (!isThere(45)) throw new Error('The phone does not answer');
}
/** root = it lets us do everything. The emulator agrees to that, a phone of somebody would not. */
function become(who: 'root' | 'unroot'): void {
  try {
    adb(who);
  } catch {
    // it has hung up in the middle of the answer
  }
  pause();
  answers();
}
function moveTo(place: string): boolean {
  try {
    adb('shell', 'cmd', 'alarm', 'set-timezone', place);
  } catch {
    // it says so when we may not
  }
  return ask('getprop persist.sys.timezone') === place;
}
/** Everybody else on this phone, our finger too, is the ordinary guest of a cable: that is how every tool of Android is used. */
function turnTheClock(place: string): boolean {
  if (moveTo(place)) return true;
  become('root');
  const turned = moveTo(place);
  become('unroot');
  return turned;
}

const BUSIEST = 4;
/** Which threads keep the processor busy at this moment, the worst one first. 100 % is one of its cores. */
export const busiest = (top: string): string =>
  top
    .split('\n')
    .flatMap((line) => {
      const [, share, who] = line.match(/^\s*(\d+(?:\.\d+)?)\s+(\S.*?)\s*$/) ?? [];
      return who ? [`${share} % ${who.replace(/\s+/g, ' ')}`] : [];
    })
    // the first list is about the whole time since each of them began
    .slice(-BUSIEST)
    .join(', ');
const busy = (): string => busiest(ask(`top -H -b -q -n 2 -d 3 -m ${BUSIEST} -s 1 -o %CPU,CMD,NAME`));

/** From everything that Android knows about its sensors: who listens to the pushes and how often, and the last pushes. */
export function pushes(sensors: string, uid: string): string[] {
  const lines = sensors.split('\n').map((line) => line.trim());
  const felt: string[] = [];
  let ours = false;
  for (const line of lines) {
    if (/: last \d+ events$/.test(line)) ours = /accelerometer/i.test(line);
    else if (ours && /^\d+ \(/.test(line)) felt.push(line);
  }
  // Android writes down the class that listens in place of the app, and a finished app has short names for its classes: only its number is sure
  const isOurs = (line: string): boolean => /\buid= *(\d+)/.exec(line)?.[1] === uid;
  return [...lines.filter((line) => isOurs(line) && line.includes('samplingPeriod')).slice(0, 8), ...felt.slice(-12)];
}

export function phone(apk: string): RealPhone {
  answers();
  if (!turnTheClock(wakingPlace(new Date()))) console.log('  this phone keeps its own time');
  const app = install(apk, TINY);
  // a phone that has ended in the middle of the day still knows how far it was, and the first day belongs to an app that knows nobody
  adb('shell', 'pm', 'clear', app);
  // A touch that waits for five seconds means "not responding", and then Android takes the app away. An emulator needs longer than that for one
  // picture of a new scene. The app of a developer may take its time
  adb('shell', 'am', 'set-debug-app', '--persistent', app);
  console.log(`  on the phone it is ${ask('date')}, and we are ${ask('id -un')}`);
  const [width, height] = TINY.size.split('x').map(Number) as [number, number];
  return {
    app,
    width,
    height,
    density: Number(TINY.density) / 160,
    patience: PATIENCE_MS,
    open: () => void adb('shell', 'am', 'start', '-n', `${app}/.MainActivity`),
    close: () => void adb('shell', 'am', 'force-stop', app),
    back: () => void adb('shell', 'input', 'keyevent', '4'),
    photo: () => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e9 }),
    busy,
    felt: () =>
      pushes(ask('dumpsys sensorservice'), /uid:(\d+)/.exec(ask(`cmd package list packages -U ${app}`))?.[1] ?? ''),
    gone: () => !isThere(5),
    // whoever listens to this phone at the moment is cut off
    copies() {
      become('root');
      const count = (age: string): number =>
        Number(ask(`find /data/user/0/${app}/cache -name 'Viro*tmp' ${age} | wc -l`) || Number.NaN);
      const found = { all: count(''), old: count('-mmin +12') };
      become('unroot');
      return found;
    },
  };
}
