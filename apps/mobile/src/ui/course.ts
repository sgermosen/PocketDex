/**
 * Which way a finger is going. Its way over the glass says that, and never its speed: phones lay a parabola through the last points, and for a
 * finger that runs and slows down before it leaves the glass, that parabola already comes back. So a sheet closed that somebody had pushed up,
 * the globe spun back, and the album lost pages. All of this runs on the thread of the fingers.
 */

/** 1 = on, -1 = back again, 0 = nobody can say yet. `edge` is the farthest that the finger has come on that way. */
export interface Course {
  way: 1 | -1 | 0;
  edge: number;
}

/** Only whoever comes back this far has turned round: a finger rolls a little when it leaves the glass. */
const ROUND = 14;
/** Less than that at the beginning is no direction. */
const SURE = 6;

const wayOf = (points: number): Course['way'] => {
  'worklet';
  return Math.abs(points) < SURE ? 0 : points < 0 ? -1 : 1;
};

/** The gesture begins, and until then the finger has gone so many points. They count from here on, so a short one has a direction as well. */
export function setOut(gone: number): Course {
  'worklet';
  return { way: wayOf(gone), edge: 0 };
}
/** The finger has moved, and is `pulled` points away from where it began. */
export function follow({ way, edge }: Course, pulled: number): Course {
  'worklet';
  if (way === 0) return { way: wayOf(pulled), edge: pulled };
  if ((edge - pulled) * way >= ROUND) return { way: way === 1 ? -1 : 1, edge: pulled };
  return { way, edge: way === 1 ? Math.max(edge, pulled) : Math.min(edge, pulled) };
}

/** So long without a move, and a finger is not quick any more. A browser goes on telling the speed of the last one. */
const REST_MS = 250;
/** How quick the finger still is when it lets go. `moved` = performance.now() of its last move. */
export function speedNow(speed: number, moved: number): number {
  'worklet';
  return performance.now() - moved > REST_MS ? 0 : speed;
}

/** The finger lets go. Which way it wants, when it was quicker than that. 0 = it was slow, and its place decides. */
export function quickWay({ way }: Course, speed: number, quick: number): Course['way'] {
  'worklet';
  if (Math.abs(speed) <= quick) return 0;
  return way || (speed < 0 ? -1 : 1);
}
/** The swing that a finger leaves behind. A speed against its own way means that it was standing still by then. */
export function swing({ way }: Course, speed: number): number {
  'worklet';
  return speed * way < 0 ? 0 : speed;
}
