/** Who stands where in a group picture, so that the middle third of everybody can be seen. Metres, no engine. */
import type { Pose2 } from '../actors/pilot.ts';
import { PODIUM } from '../clay/podium.ts';
import { smooth } from '../math.ts';

/** The keeper is taller than most friends and stands behind them. */
export const KEEPER_M = 1.25;
/** A friend is about as wide as it is tall, arms and ears included. */
export const wideAs = (height: number): number => height * 0.95;
const KEEPER_WIDE = 0.62;

export interface Place {
  at: Pose2;
  /** Height of the podium below the feet, or 0. */
  raised: number;
}
export interface Group {
  /** In the order of the heights that came in. */
  friends: Place[];
  keeper: Place | null;
  /** Where the podium stands. */
  podium: { x: number; z: number } | null;
  width: number;
  height: number;
}

/** From the middle of a friend in front to the middle of the picture. */
const aside = (height: number): number => 0.5 * height + 0.28;
/** Two stand closer together than three: nobody has to look through between them. */
const beside = (height: number): number => 0.5 * height + 0.06;
const BEHIND = -0.95;
const NEAR = 0.12;

/** One in the middle. Two lean towards each other. Three: the tallest on the podium behind the others. The keeper behind on the left. */
export function groupOf(heights: readonly number[], keeper: boolean): Group {
  const spots: Place[] = [];
  let podium: Group['podium'] = null;
  if (heights.length === 1) spots.push({ at: { x: 0, z: 0, yaw: 0 }, raised: 0 });
  else if (heights.length === 2)
    heights.forEach((height, i) => {
      const side = i ? 1 : -1;
      spots.push({ at: { x: side * beside(height), z: 0, yaw: -side * 13 }, raised: 0 });
    });
  else if (heights.length > 2) {
    // of two that are the same size the one who came last goes up: the others can stay where they are
    const tall = heights.reduce((best, height, i) => (height >= heights[best]! ? i : best), 0);
    podium = { x: 0, z: BEHIND };
    let side = -1;
    heights.forEach((height, i) => {
      if (i === tall) return void spots.push({ at: { x: 0, z: BEHIND, yaw: 0 }, raised: PODIUM.height });
      spots.push({ at: { x: side * aside(height), z: NEAR, yaw: -side * 9 }, raised: 0 });
      side = 1;
    });
  }

  const boxes = spots.map(({ at, raised }, i) => ({
    left: at.x - wideAs(heights[i]!) / 2,
    right: at.x + wideAs(heights[i]!) / 2,
    top: raised + heights[i]!,
  }));
  let own: Place | null = null;
  if (keeper) {
    const left = Math.min(...boxes.map((box) => box.left));
    // half hidden behind the shoulder of the first friend, and nearer to the podium than to the edge
    const x = boxes.length ? left - KEEPER_WIDE * 0.1 : 0;
    own = { at: { x, z: boxes.length ? -0.5 : 0, yaw: boxes.length ? 10 : 0 }, raised: 0 };
    boxes.push({ left: x - KEEPER_WIDE / 2, right: x + KEEPER_WIDE / 2, top: KEEPER_M });
  }
  if (boxes.length === 0) return { friends: [], keeper: null, podium: null, width: 1, height: 1 };

  // the whole group into the middle of the picture
  const [left, right] = [Math.min(...boxes.map((box) => box.left)), Math.max(...boxes.map((box) => box.right))];
  const middle = (left + right) / 2;
  const moved = (place: Place): Place => ({ ...place, at: { ...place.at, x: place.at.x - middle } });
  return {
    friends: spots.map(moved),
    keeper: own && moved(own),
    podium: podium && { ...podium, x: podium.x - middle },
    width: right - left,
    height: Math.max(...boxes.map((box) => box.top)),
  };
}

/** The ground of this group: flat, with one step up onto the podium. */
export const groundOf =
  ({ podium }: Group) =>
  (x: number, z: number): number =>
    podium ? PODIUM.height * (1 - smooth(PODIUM.radius * 0.9, PODIUM.radius * 1.25, Math.hypot(x - podium.x, z - podium.z))) : 0;
