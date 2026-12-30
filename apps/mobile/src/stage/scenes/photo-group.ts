/** Who stands where in a group picture, so that the middle third of everybody can be seen. Metres, no engine. */
import type { Pose2 } from '../actors/pilot.ts';
import { PODIUM } from '../clay/podium.ts';
import { smooth } from '../math.ts';

/** How much room somebody needs. */
export interface Size {
  tall: number;
  /** Arms, ears and tails included. */
  wide: number;
}
/** The keeper is taller than most friends and stands behind them. */
export const KEEPER: Size = { tall: 1.25, wide: 0.62 };

export interface Place {
  at: Pose2;
  /** Height of the podium below the feet, or 0. */
  raised: number;
}
export interface Group {
  /** In the order in which they came in. */
  friends: Place[];
  keeper: Place | null;
  /** Where the podium stands. */
  podium: { x: number; z: number } | null;
  width: number;
  height: number;
}

const BEHIND = -0.95;
/** Two stand shoulder to shoulder. */
const GAP = 0.05;

/**
 * One in the middle. Two are turned towards each other a little. Three: the tallest on the podium behind the others. The keeper behind on
 * the left. The first one of the others keeps the left side, so that nobody changes places without a reason.
 */
export function groupOf(friends: readonly Size[], keeper: boolean): Group {
  const spots: Place[] = [];
  let podium: Group['podium'] = null;
  if (friends.length === 1) spots.push({ at: { x: 0, z: 0, yaw: 0 }, raised: 0 });
  else if (friends.length === 2)
    friends.forEach(({ wide }, i) => {
      const side = i ? 1 : -1;
      spots.push({ at: { x: side * (wide / 2 + GAP), z: 0, yaw: -side * 13 }, raised: 0 });
    });
  else if (friends.length > 2) {
    // of two that are the same size the one who came last goes up: the others can stay where they are
    const best = friends.reduce((top, { tall }, i) => (tall >= friends[top]!.tall ? i : top), 0);
    // the shoulders in front leave more than the middle third of whoever stands behind them
    const free = Math.max(0.24, friends[best]!.wide / 6 + 0.1);
    podium = { x: 0, z: BEHIND };
    let side = -1;
    friends.forEach(({ wide }, i) => {
      if (i === best) return void spots.push({ at: { x: 0, z: BEHIND, yaw: 0 }, raised: PODIUM.height });
      spots.push({ at: { x: side * (wide / 2 + free), z: 0.12, yaw: -side * 9 }, raised: 0 });
      side = 1;
    });
  }

  const boxes = spots.map(({ at, raised }, i) => {
    const { tall, wide } = friends[i]!;
    return { left: at.x - wide / 2, right: at.x + wide / 2, top: raised + tall };
  });
  let own: Place | null = null;
  if (keeper) {
    const alone = boxes.length === 0;
    // behind the shoulder of the first friend. From where the camera stands it comes a little nearer to the middle than it is
    const x = alone ? 0 : Math.min(...boxes.map((box) => box.left)) - KEEPER.wide / 6 - 0.14;
    own = { at: { x, z: alone ? 0 : -0.35, yaw: alone ? 0 : 10 }, raised: 0 };
    boxes.push({ left: x - KEEPER.wide / 2, right: x + KEEPER.wide / 2, top: KEEPER.tall });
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
  ({ podium }: Pick<Group, 'podium'>) =>
  (x: number, z: number): number => {
    if (!podium) return 0;
    const away = Math.hypot(x - podium.x, z - podium.z) / PODIUM.radius;
    return PODIUM.height * (1 - smooth(0.9, 1.25, away));
  };
