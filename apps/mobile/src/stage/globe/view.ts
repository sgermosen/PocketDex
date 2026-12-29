/** Where the camera is on the map: behind the keeper, or so far away that the whole snow globe stands on the table. Pure. */
import { hillsWidth } from '@game/globe';
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { fitDistance, focalLength, freeArea } from '../camera/shots.ts';
import type { V3 } from '../math.ts';
import { clamp, mix, mix3, smooth } from '../math.ts';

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

export function overviewShot(radiusM: number, yaw: number, screen: Screen, margins: Margins): Shot {
  const glass = glassOf(radiusM);
  return {
    target: [0, glass * 0.06, 0],
    yaw,
    pitch: 34,
    distance: fitDistance({ width: glass * 2.5, height: glass * 2.2 }, OVERVIEW_FOV, screen, margins, 0.94),
    fov: OVERVIEW_FOV,
  };
}

/** On the way between both the picture glides evenly: the closer the camera is, the slower it may move sideways. */
export function wayBetween(close: Shot, wide: Shot, distance: number, wantsWide: boolean): Shot {
  const t = smooth(
    0,
    1,
    (distance - close.distance * FOLLOW_ZOOM[1]) / (wide.distance * 0.8 - close.distance * FOLLOW_ZOOM[1]),
  );
  const aim = wantsWide ? wide : close;
  return { ...aim, target: mix3(close.target, wide.target, t) };
}
