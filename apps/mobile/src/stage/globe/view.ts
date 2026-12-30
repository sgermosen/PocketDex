/** Where the camera is on the map: behind the keeper, or so far away that the whole snow globe stands on the table. Pure. */
import { hillsWidth } from '@game/globe';
import type { Limits } from '../camera/rig.ts';
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { fitDistance, focalLength, freeArea } from '../camera/shots.ts';
import type { V3 } from '../math.ts';
import { clamp, mix } from '../math.ts';
import { LITTLE_STANDS } from './flight.ts';

/** From here somebody who waits is seen out of the Mist, and from there nobody is any more. */
export const PEEK_M = 85;
export const HIDE_M = 100;
export const FOLLOW_M = 27;
export const FOLLOW_ZOOM: [near: number, far: number] = [0.42, 2.25];
const FOLLOW_FOV = 52;
const OVERVIEW_FOV = 36;
const RAD = Math.PI / 180;

/** Points between the shoes of the keeper and the panel below. */
const GROUND_BELOW = 26;

/** Close to the keeper the camera looks over the roofs into the sky, from higher up it shows the way. */
export function followShot(feet: V3, yaw: number, zoom: number, screen: Screen, margins: Margins): Shot {
  const [near, far] = FOLLOW_ZOOM;
  const t = clamp(Math.log(zoom / near) / Math.log(far / near), 0, 1);
  const pitch = mix(9, 50, t ** 1.9);
  // the camera looks at a point ahead of the keeper, who stands in the lower third: there is more to see ahead than behind
  let ahead = 8.5 * zoom ** 0.75;
  let above = 3.4;
  // the higher the panels are, the closer that point comes to the keeper, until the shoes are above them
  const [sin, cos, focal] = [Math.sin(pitch * RAD), Math.cos(pitch * RAD), focalLength(screen, FOLLOW_FOV)];
  const lowest = freeArea(screen, margins).height / 2 - GROUND_BELOW;
  const share =
    (lowest * FOLLOW_M * zoom) / (focal * (ahead * sin + above * cos) + lowest * (ahead * cos - above * sin));
  if (share < 1) [ahead, above] = [ahead * share, above * share];
  return {
    target: [feet[0] - Math.sin(yaw * RAD) * ahead, feet[1] + above, feet[2] - Math.cos(yaw * RAD) * ahead],
    yaw,
    pitch,
    distance: FOLLOW_M,
    fov: FOLLOW_FOV,
  };
}

/** The glass goes around the hills outside of the globe. */
export const glassOf = (radiusM: number): number => (radiusM + hillsWidth(radiusM)) * 1.05;

/** From here everybody looks at the table: the window of the room lies on the shoulder of the glass, and not in front of the house. */
export const TABLE_YAW = 70;

/**
 * What fingers may do with the globe on its table. On a wide screen the camera stands so near that a third of the way would end in the mist
 * between the two worlds. And whoever has pulled it close gets all of it back after a while: not everybody knows how one goes away again.
 */
export const atTheTable = (radiusM: number): Limits => ({
  yaw: null,
  pitch: [14, 78],
  zoom: [0.3, 1.12],
  nearest: glassOf(radiusM) * LITTLE_STANDS,
  table: true,
  returns: 20,
});

/** What has to be seen of the globe, in radii of its glass: its foot is wider than the glass. */
const WIDE = 2.36;
const WITH_ITS_FOOT = 2.2;
const DOWN_TO_THE_BRASS = 1.72;

export function overviewShot(radiusM: number, screen: Screen, margins: Margins): Shot {
  const glass = glassOf(radiusM);
  const room = freeArea(screen, margins);
  // where little room is left the foot stands behind the panel: everybody wants to see the world, and nobody the wood
  const tall = clamp((WIDE * room.height) / room.width, DOWN_TO_THE_BRASS, WITH_ITS_FOOT);
  const foot = (tall - DOWN_TO_THE_BRASS) / (WITH_ITS_FOOT - DOWN_TO_THE_BRASS);
  return {
    target: [0, glass * mix(0.17, -0.1, foot), 0],
    yaw: TABLE_YAW,
    pitch: 32,
    distance: fitDistance({ width: glass * WIDE, height: glass * tall }, OVERVIEW_FOV, screen, margins, 0.94),
    fov: OVERVIEW_FOV,
  };
}
