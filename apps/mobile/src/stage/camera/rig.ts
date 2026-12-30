/** The camera operator: follows a wish softly, lets fingers turn and zoom within limits, and never moves more than calm eyes like. */
import type { V3 } from '../math.ts';
import { clamp, ease, easeAngle, mix, mix3, turnBetween } from '../math.ts';
import type { Shot } from './shots.ts';

export interface Limits {
  /** Degrees to each side of the wish. null = all the way round. */
  yaw: number | null;
  pitch: [low: number, high: number];
  /** Factors of the wished distance. */
  zoom: [near: number, far: number];
  /** Metres. No finger comes closer than this, however near the camera stands already because the screen is wide. */
  nearest?: number;
  /** Fingers turn the thing on the table instead of walking around it: light and background stay where they are. It soon shows its face again. */
  table?: boolean;
  /** Seconds without a finger until the camera goes back to its wish: what the screen has laid on the picture fits again. Nothing = it stays. */
  returns?: number;
}
export const STILL: Limits = { yaw: 0, pitch: [0, 0], zoom: [1, 1] };

const REST: Shot = { target: [0, 0.5, 0], yaw: 0, pitch: 10, distance: 4, fov: 40 };
/** Seconds without a finger until a thing on the table shows its face again. */
const TABLE_S = 5;

export function createRig() {
  let goal: Shot = REST;
  let now: Shot = REST;
  let limits: Limits = STILL;
  /** What the fingers have changed. */
  let hand = { yaw: 0, pitch: 0, zoom: 1 };
  let spin = 0;
  let touching = false;
  let halfLife = 0.16;
  let shaken = 0;
  let time = 0;
  let calm = false;
  let untouched = 0;
  let table = 0;

  const bounded = (): void => {
    const { nearest = 0 } = limits;
    hand = {
      yaw: limits.yaw === null ? hand.yaw : clamp(hand.yaw, -limits.yaw, limits.yaw),
      pitch: clamp(hand.pitch, limits.pitch[0] - goal.pitch, limits.pitch[1] - goal.pitch),
      zoom: clamp(hand.zoom, Math.max(limits.zoom[0], Math.min(1, nearest / goal.distance)), limits.zoom[1]),
    };
    if (limits.pitch[0] === limits.pitch[1]) hand.pitch = 0;
  };
  /** The goal, together with what the fingers have changed. */
  const wish = (): Shot => ({
    ...goal,
    yaw: goal.yaw + (limits.table ? 0 : hand.yaw),
    pitch: goal.pitch + hand.pitch,
    distance: goal.distance * hand.zoom,
  });

  return {
    /** Where the camera should be. Reached softly. */
    aim(shot: Partial<Shot>, speed?: number): void {
      goal = { ...goal, ...shot };
      if (speed !== undefined) halfLife = speed;
      bounded();
    },
    /** What fingers may do in this scene. Forgets what they did in the last one. */
    allow(next: Limits): void {
      limits = next;
      hand = { yaw: 0, pitch: 0, zoom: 1 };
      spin = 0;
      table = 0;
    },
    /** Stands there at once. */
    jump(shot: Shot): void {
      now = shot;
      goal = shot;
    },
    /** The rest of the way in one step. */
    arrive(): void {
      now = wish();
    },
    setCalm(value: boolean): void {
      calm = value;
    },
    shake(strength: number): void {
      if (!calm) shaken = Math.max(shaken, clamp(strength, 0, 1));
    },

    touch(down: boolean): void {
      touching = down;
      if (down) spin = 0;
      untouched = 0;
    },
    turn(yaw: number, pitch: number): void {
      hand = { ...hand, yaw: hand.yaw + yaw, pitch: hand.pitch + pitch };
      bounded();
      untouched = 0;
    },
    /** Goes on turning a little after the finger has left. Degrees per second. */
    fling(speed: number): void {
      if (!calm) spin = clamp(speed, -260, 260);
    },
    zoom(factor: number): void {
      hand = { ...hand, zoom: hand.zoom * factor };
      bounded();
      untouched = 0;
    },
    /** Takes a turn that was made by fingers back into the wish. */
    settleYaw(yaw: number): void {
      goal = { ...goal, yaw };
      hand = { ...hand, yaw: 0 };
    },
    /** Angle of the thing on the table in degrees. */
    get table(): number {
      return table;
    },
    /** Seconds since somebody touched the picture. */
    get untouched(): number {
      return untouched;
    },
    get yaw(): number {
      return goal.yaw + hand.yaw;
    },
    get zoomed(): number {
      return hand.zoom;
    },
    /** Fingers have changed the view: what a screen has laid on a place of the picture does not fit there now. */
    get turned(): boolean {
      return Math.abs(turnBetween(0, hand.yaw)) > 1 || Math.abs(hand.pitch) > 1 || Math.abs(Math.log(hand.zoom)) > 0.02;
    },
    get shot(): Readonly<Shot> {
      return now;
    },
    /** The place on the ground where the camera is going to stand. Whoever looks at us looks there, also while the camera is still flying. */
    get stand(): { x: number; z: number } {
      const { target, yaw, pitch, distance } = wish();
      const away = Math.cos((pitch * Math.PI) / 180) * distance;
      return {
        x: target[0] + Math.sin((yaw * Math.PI) / 180) * away,
        z: target[2] + Math.cos((yaw * Math.PI) / 180) * away,
      };
    },

    step(dt: number): Shot {
      time += dt;
      if (!touching) untouched += dt;
      if (!touching && Math.abs(spin) > 0.5) {
        hand = { ...hand, yaw: hand.yaw + spin * dt };
        spin *= 1 - ease(0.28, dt);
        bounded();
      }
      const share = ease(touching ? Math.min(halfLife, 0.05) : halfLife, dt);
      const { returns = Number.POSITIVE_INFINITY } = limits;
      // slowly: nobody is startled
      const back = ease(calm ? 1 : 0.5, dt);
      if (untouched > (limits.table ? TABLE_S : returns))
        hand = { ...hand, yaw: hand.yaw - turnBetween(0, hand.yaw) * back };
      if (untouched > returns) hand = { ...hand, pitch: mix(hand.pitch, 0, back), zoom: hand.zoom ** (1 - back) };
      if (limits.table) table = mix(table, -hand.yaw, ease(0.05, dt));
      const to = wish();
      now = {
        target: mix3(now.target, to.target, share),
        yaw: easeAngle(now.yaw, to.yaw, share),
        pitch: mix(now.pitch, to.pitch, share),
        // zooming feels even when the logarithm moves evenly
        distance: Math.exp(mix(Math.log(now.distance), Math.log(to.distance), share)),
        fov: mix(now.fov, to.fov, share),
      };
      if (shaken < 0.01) return now;
      const wobble = shaken * now.distance * 0.012;
      shaken *= 1 - ease(0.12, dt);
      const offset: V3 = [Math.sin(time * 61) * wobble, Math.sin(time * 73 + 1) * wobble, 0];
      return { ...now, target: [now.target[0] + offset[0], now.target[1] + offset[1], now.target[2]] };
    },

    /** Has it (nearly) arrived? */
    arrived(): boolean {
      const [a, b] = [now, wish()];
      return (
        Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2]) <
          b.distance * 0.03 &&
        Math.abs(turnBetween(a.yaw, b.yaw)) < 2 &&
        Math.abs(a.pitch - b.pitch) < 2 &&
        Math.abs(Math.log(a.distance / b.distance)) < 0.03
      );
    },
  };
}
export type Rig = ReturnType<typeof createRig>;
export const rig = createRig();
