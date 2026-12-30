/**
 * A pretend phone that walks: clock, step counter, compass and position move together, much faster than a real family.
 * Used by the browser harness and by automated runs on an emulator. Knows nothing about browsers.
 */
import type { LatLng } from '@game/core';
import { BALANCE, M_PER_DEG } from '@game/core';
import type {
  CameraService,
  ClockService,
  CompassService,
  GpsFix,
  LocationService,
  NotificationService,
  Permission,
  StepService,
} from '../../contracts/services.ts';
import { circle } from '../shared/heading.ts';
import { createListeners } from '../shared/listeners.ts';
import { write } from './diary.ts';

/** An easy family pace. */
const PACE_MS = 1.3;
/** Pretend seconds between two breaks, in which React may draw. */
const SECONDS_PER_BREAK = 10;
const HOUR = 3_600_000;
/** In the middle of the ocean: nobody lives here, and the development server invents a town for every place. */
const PRETEND_HOME: LatLng = { lat: 0.5, lng: -20.5 };

export interface WalkOptions {
  /** Metres per second. More than 3.6 is "too fast" for the game. */
  speed?: number;
  /** One pretend second takes one real second. For watching, and for pictures of somebody who walks. */
  live?: boolean;
}
/** notes = may it show reminders? */
type Asked = 'steps' | 'location' | 'camera' | 'notes';
export interface Simulation {
  clock: ClockService;
  steps: StepService;
  compass: CompassService;
  location: LocationService;
  camera: CameraService;
  notes: Pick<NotificationService, 'status' | 'request'>;
  /** Metres of one step, set by the harness from the age of the player. */
  stride(metres: number): void;
  /** Where the pretend phone is, for placing a globe there. */
  whereabouts(): LatLng;
  /** Called after every pretend second of walking, because real timers cannot follow. */
  onSecond(listener: () => void): () => void;
  walk(metres: number, headingDeg?: number, options?: WalkOptions): Promise<void>;
  stop(): void;
  turn(headingDeg: number): void;
  heading(): number;
  /** Local time of the pretend phone: '16:30', or a moment such as '2026-12-24T18:00'. '2027-08-02T10:00+02:00' also takes the phone to where it is this late. */
  setTime(time: string): void;
  /** Moves the clock forward without walking. */
  skip(ms: number): void;
  /** answer: what somebody taps when the phone asks. 'unasked' = "no, but ask me again". */
  setPermission(which: Asked, permission: Permission, answer?: Permission): void;
}

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function createSimulation(realNow: () => number = Date.now): Simulation {
  const stepListeners = createListeners<[{ steps: number; t: number }]>();
  const headingListeners = createListeners<[number]>();
  const fixListeners = createListeners<[GpsFix]>();
  const seconds = createListeners<[]>();
  const permissions: Record<Asked, Permission> = {
    steps: 'granted',
    location: 'granted',
    camera: 'granted',
    notes: 'unasked',
  };
  const answers: Record<Asked, Permission> = { ...permissions, notes: 'granted' };
  let offset = 0;
  let heading = 0;
  let strideM: number = BALANCE.movement.strideM.kid;
  let place = { ...PRETEND_HOME };
  let walks = 0;

  const now = (): number => realNow() + offset;
  // The globe sleeps at night, and tests run at any hour. So it is three in the afternoon where this phone lives.
  let tz = Math.round((15 * HOUR - (realNow() % (24 * HOUR))) / 900_000) * 15;
  // no place on Earth is further away than this, and the server knows it
  if (tz > 12 * 60) tz -= 24 * 60;

  function sendFix(speed: number): void {
    fixListeners.emit({ ...place, accuracyM: 6, speed, t: now() });
  }
  function turn(next: number): void {
    heading = circle(next);
    headingListeners.emit(heading);
  }
  const sensor = (which: Asked) => ({
    status: async (): Promise<Permission> => permissions[which],
    async request(): Promise<Permission> {
      if (permissions[which] === 'unasked') {
        write('asked', which);
        permissions[which] = answers[which];
      }
      return permissions[which];
    },
  });

  return {
    clock: { now, tz: () => tz },
    steps: { ...sensor('steps'), watch: (onSteps) => stepListeners.add(onSteps) },
    compass: {
      watch(onHeading) {
        onHeading(heading);
        return headingListeners.add(onHeading);
      },
    },
    location: {
      supported: true,
      ...sensor('location'),
      watch(onFix) {
        const stop = fixListeners.add(onFix);
        // a real phone also knows quite soon where it is
        const first = setTimeout(() => sendFix(0), 0);
        return () => {
          clearTimeout(first);
          stop();
        };
      },
      once: async () => ({ ...place }),
    },
    camera: sensor('camera'),
    notes: sensor('notes'),
    stride(metres) {
      strideM = metres;
    },
    whereabouts: () => ({ ...place }),
    onSecond: (listener) => seconds.add(listener),
    async walk(metres, headingDeg = heading, { speed = PACE_MS, live = false } = {}) {
      const mine = ++walks;
      turn(headingDeg);
      let left = metres;
      let owed = 0;
      for (let second = 1; left > 0 && mine === walks; second++) {
        const length = Math.min(speed, left);
        left -= length;
        const rad = (heading * Math.PI) / 180;
        place = {
          lat: place.lat + (Math.cos(rad) * length) / M_PER_DEG,
          lng: place.lng + (Math.sin(rad) * length) / (M_PER_DEG * Math.cos((place.lat * Math.PI) / 180)),
        };
        if (live) await pause(1000);
        else offset += 1000;
        owed += length / strideM;
        const steps = left > 0 ? Math.floor(owed) : Math.round(owed);
        owed -= steps;
        if (steps > 0) stepListeners.emit({ steps, t: now() });
        sendFix(speed);
        if (!live) seconds.emit();
        if (!live && second % SECONDS_PER_BREAK === 0) await pause(0);
      }
      // standing still again: position filters need to see it
      sendFix(0);
    },
    stop() {
      walks++;
    },
    turn,
    heading: () => heading,
    setTime(time) {
      const clockTime = /^(\d{1,2}):(\d{2})$/.exec(time);
      if (clockTime) {
        const day = 24 * HOUR;
        const wanted = (Number(clockTime[1]) * 60 + Number(clockTime[2])) * 60_000;
        // always forward: time that runs backwards does not exist for the rules
        offset += (((wanted - ((now() + tz * 60_000) % day)) % day) + day) % day;
        return;
      }
      // it lives where it is the afternoon now, so an hour alone says nothing about the time in London
      const zone = /([+-])(\d{2}):(\d{2})$/.exec(time);
      if (zone) tz = (Number(zone[2]) * 60 + Number(zone[3])) * (zone[1] === '-' ? -1 : 1);
      if (zone) time = time.slice(0, zone.index);
      const at = Date.parse(/[zZ]$/.test(time) ? time : `${time}Z`);
      if (!Number.isFinite(at)) throw new Error(`Not a time: ${time}`);
      offset = at - tz * 60_000 - realNow();
    },
    skip(ms) {
      offset += ms;
    },
    setPermission(which, permission, answer = 'granted') {
      permissions[which] = permission;
      answers[which] = answer;
    },
  };
}

/** The one pretend phone. */
export const simulation = createSimulation();
