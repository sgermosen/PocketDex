/** The camera of the globe: outside of the glass, behind the keeper, and on the way between the two. */
import type { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { cameraNow, TRUE_M } from '../camera/now.ts';
import type { Limits } from '../camera/rig.ts';
import { rig, STILL } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import type { Phase } from '../director.ts';
import { director } from '../director.ts';
import { paint } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { ease, scaled, turnBetween } from '../math.ts';
import { turn } from '../place.ts';
import { useFrameSize } from '../scenes/use-shot.ts';
import { useCalm } from '../use-quality.ts';
import type { Way } from './flight.ts';
import { fogIn, hazeAt, isLow, isThrough, shotOnWay, VEIL_S, veilAt, wayBetween, worldsAt } from './flight.ts';
import type { Follower, Walk } from './follow.ts';
import { cameraOfHeading, cameraTowards, createLazyTurn, headingOfYaw } from './follow.ts';
import { mapWork } from './MapLayer.tsx';
import { worldsNow } from './rising.ts';
import { atTheTable, FOLLOW_ZOOM, followShot, glassOf, overviewShot, TABLE_YAW } from './view.ts';

/** The camera leaves the fingers' choice alone for this long. */
const HANDS_OFF_S = 10;
/** Degrees to each side in which somebody is well in the picture of an upright phone. */
const IN_VIEW = 8;
/** Degrees per second that the globe turns on its table, and how long it rests after a finger has turned it. */
const TURNS = 1.6;
const RESTS_S = 6;
/** Before the walk begins, everybody has a moment to look at the whole globe. */
const LOOK_S = 0.8;
/** A walk that is older than this goes on where it was: nobody flies through the glass after every meeting. */
const BEGINS_MS = 30_000;
const BEGINS_M = 3;

const INSIDE: Limits = { yaw: null, pitch: [6, 66], zoom: FOLLOW_ZOOM };

/** Turn of the camera towards somebody near. null = nobody, or so close that every direction is right. */
function towards(key: string | undefined, { x, z }: Readonly<Walk>): number | null {
  const it = key === undefined ? undefined : useWorld.getState().near.find((one) => one.key === key);
  if (!it) return null;
  const [east, south] = [it.pos.x - x, -it.pos.y - z];
  return Math.hypot(east, south) < 4 ? null : cameraTowards(east, south);
}

const curtain = (): Phase => director.store.getState().phase;
const justBegun = (): boolean => {
  const outing = useGame.getState().player?.outing;
  // not its playing time: that is counted in large steps, and a slow phone needs a while until it is here
  return !!outing && !outing.sunset && services.clock.now() - outing.startedAt < BEGINS_MS && outing.meters < BEGINS_M;
};

interface Flight {
  from: Shot;
  way: Way;
  /** Below 0: it waits, and everybody looks. */
  seconds: number;
  /** The camera has been where there is nothing but mist. */
  through: boolean;
  landed(): void;
}

export interface GlobeView {
  /** Some of the little world can be seen, or will be in a moment. */
  outside: boolean;
  /** The snow globe turns on its table, and the light of the room stays where it is. */
  globe: RefObject<ViroNode | null>;
  /** The shadows are those of the streets around the keeper. */
  low: boolean;
  /** How often the camera has gone through the glass. */
  passed: number;
  /** For the weather. */
  fog: RefObject<[from: number, to: number, thicker: number]>;
}

export function useGlobeView(
  scene: Extract<StageScene, { kind: 'globe' }>,
  radiusM: number,
  ground: (x: number, z: number) => number,
  follower: Follower,
): GlobeView {
  const wide = scene.view === 'overview';
  const calm = useCalm();
  const frame = useFrameSize();
  const { lookAt } = scene;
  const latest = useRef({ wide, frame, calm, radiusM, ground, lookAt });
  useEffect(() => {
    latest.current = { wide, frame, calm, radiusM, ground, lookAt };
  });
  const [begins] = useState(() => !wide && !calm && justBegun());
  const [outside, setOutside] = useState(wide || begins);
  const [low, setLow] = useState(!outside);
  const [passed, setPassed] = useState(0);
  const globe = useRef<ViroNode>(null);
  const fog = useRef<[number, number, number]>([60, 200, 0]);

  useEffect(() => {
    const ahead = (): number => cameraOfHeading(useWorld.getState().headingDeg);
    const lazy = createLazyTurn(ahead());
    /** Where the front of the globe should look, and where it looks. */
    let front = TABLE_YAW;
    let shown = front;
    let flight: Flight | null = null;
    /** Where the camera was sent last. */
    let sentWide = latest.current.wide || begins;
    let { width } = latest.current.frame.screen;
    let size = latest.current.radiusM;

    const limits = (): Limits => (sentWide ? atTheTable(latest.current.radiusM) : INSIDE);
    const outsideShot = (): Shot => {
      const { frame: area, radiusM: reach } = latest.current;
      return overviewShot(reach, area.screen, area.margins);
    };
    const feet = (): V3 => {
      const { x, z } = follower.now;
      return [x, latest.current.ground(x, z), z];
    };
    const insideShot = (yaw: number, zoom: number): Shot => {
      const { frame: area } = latest.current;
      return followShot(feet(), yaw, zoom, area.screen, area.margins);
    };
    const showWorlds = (veil: number): void => {
      const { distance } = rig.shot;
      const glass = glassOf(latest.current.radiusM);
      const worlds = worldsAt(distance, glass);
      const mist = Math.max(worlds.mist, veil);
      Object.assign(worldsNow, worlds, { mist });
      paint('glass', 'stage_mist', [mist, 0, 1, 0]);
      setOutside(sentWide || flight !== null || worlds.little > 0);
      setLow(isLow(distance, glass));
    };

    const take = (toWide: boolean, look: number): void => {
      flight?.landed();
      sentWide = toWide;
      const from = rig.shot;
      // two fingers in the middle of the flight would pull the camera out of the mist
      rig.allow(STILL);
      if (!toWide) lazy.set(ahead());
      const to = toWide ? outsideShot() : insideShot(lazy.yaw, 1);
      flight = {
        from,
        way: wayBetween(from.distance, to.distance, glassOf(latest.current.radiusM)),
        seconds: -look,
        through: false,
        landed: director.loading(false, 'the way through the glass'),
      };
    };
    /** The streets must be there before somebody arrives in them. */
    const mayFly = (): boolean => sentWide || (mapWork.store.getState().near && curtain() === 'open');

    const goal = (): Shot => (sentWide ? outsideShot() : insideShot(lazy.yaw, 1));
    /** Nobody sees anything now: the camera turns to where the phone looks, or the globe shows its face again. */
    const hide = (now: Flight): void => {
      now.through = true;
      if (sentWide) front = shown = TABLE_YAW;
      else lazy.set(ahead());
    };
    const fly = (now: Flight, dt: number, quiet: boolean): number => {
      const waited = now.seconds <= 0;
      if (!waited || mayFly()) now.seconds += dt;
      if (waited && now.seconds > 0) setPassed((times) => times + 1);
      const { from, way, seconds } = now;
      if (quiet) {
        if (!now.through && seconds >= VEIL_S / 2) hide(now);
        rig.jump(now.through ? goal() : from);
        if (seconds >= VEIL_S) end(now);
        return veilAt(seconds);
      }
      const glass = glassOf(latest.current.radiusM);
      const away = seconds <= 0 ? from.distance : way.distance(seconds);
      if (!now.through && isThrough(from.distance, away, glass)) {
        hide(now);
        rig.jump(shotOnWay(from, goal(), away, glass));
      } else rig.aim(seconds <= 0 ? from : shotOnWay(from, goal(), away, glass), 0.05);
      if (seconds >= way.seconds) end(now);
      return 0;
    };
    const end = (now: Flight): void => {
      now.landed();
      flight = null;
      rig.allow(limits());
    };
    /** The map of the family is here, or a grown-up has changed it: another globe stands there, as large on the screen as the one before. */
    const exchange = (before: number): void => {
      if (flight ? flight.through || sentWide : !sentWide) return;
      const { target, distance } = rig.shot;
      const times = glassOf(latest.current.radiusM) / glassOf(before);
      rig.jump({ ...rig.shot, target: scaled(target, times), distance: distance * times });
      if (!flight) return rig.allow(limits());
      flight.from = rig.shot;
      // the camera waits for the new streets in the air. Calm eyes have mist before them by then, and that stays
      if (!latest.current.calm || flight.seconds <= 0) take(false, flight.seconds > 0 ? 0 : LOOK_S);
    };

    // the first picture of the set
    rig.allow(limits());
    if (sentWide) rig.jump(outsideShot());
    else {
      // from above, coming down when the curtain opens
      const home = insideShot(lazy.yaw, 1);
      rig.jump(latest.current.calm ? home : { ...home, pitch: home.pitch + 16, distance: home.distance * 1.9 });
    }
    showWorlds(0);
    if (begins) take(false, LOOK_S);

    const stop = loop.onFrame(({ dt }) => {
      const { wide: wanted, calm: quiet, lookAt: friend, radiusM: reach } = latest.current;
      const { screen } = latest.current.frame;
      const now = follower.now;
      if (reach !== size) {
        exchange(size);
        size = reach;
      }
      if (wanted !== sentWide) take(wanted, 0);
      let veil = 0;
      if (flight) veil = fly(flight, dt, quiet);
      else if (sentWide) {
        // fingers turn the globe instead of walking around the table
        front -= turnBetween(TABLE_YAW, rig.yaw);
        rig.settleYaw(TABLE_YAW);
        if (!quiet && rig.untouched > RESTS_S && curtain() === 'open') front += dt * TURNS;
        rig.aim(outsideShot(), 0.3);
      } else {
        const way = now.walking ? cameraOfHeading(headingOfYaw(now.yaw)) : towards(friend, now);
        if (!quiet && way !== null && rig.untouched > HANDS_OFF_S) {
          if (Math.abs(rig.yaw - lazy.yaw) > 0.01) {
            // what the fingers have turned is the new beginning
            lazy.set(rig.yaw);
            rig.settleYaw(rig.yaw);
          }
          lazy.step(way, dt, now.walking ? undefined : IN_VIEW);
        }
        // the camera looks ahead of the keeper in the direction that the fingers have chosen
        const { target } = insideShot(rig.yaw, rig.zoomed);
        rig.aim({ ...insideShot(lazy.yaw, rig.zoomed), target }, rig.shot.distance > TRUE_M ? 0.3 : 0.14);
      }
      if (screen.width !== width) {
        // somebody has turned the phone: everything on the screen has another place at once
        width = screen.width;
        if (!flight) rig.arrive();
      }
      showWorlds(veil);
      shown += (front - shown) * ease(0.05, dt);
      worldsNow.turned = shown;
      turn(globe, [0, shown, 0]);

      const { distance } = rig.shot;
      const { scale } = cameraNow;
      const [near, far] = hazeAt(distance, reach, glassOf(reach));
      const { mist } = worldsNow;
      fog.current = [...fogIn([near * scale, far * scale], distance * scale, mist), mist];
    });
    return () => {
      stop();
      flight?.landed();
      paint('glass', 'stage_mist', [0, 0, 1, 0]);
    };
  }, [follower, begins]);

  return { outside, low, globe, passed, fog };
}
