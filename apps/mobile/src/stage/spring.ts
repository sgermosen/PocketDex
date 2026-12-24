/** Something that swings back to its place after a push. Small steps keep it calm on a slow phone, too. Pure. */
const STEP = 1 / 240;

export function createSpring(stiffness: number, damping: number, rest = 0) {
  let value = rest;
  let speed = 0;
  let goal = rest;
  let quiet = true;
  return {
    push(by: number): void {
      speed = by;
      quiet = false;
    },
    /** Where it wants to be. */
    pull(to: number): void {
      if (to === goal) return;
      goal = to;
      quiet = false;
    },
    set(to: number): void {
      [value, goal, speed, quiet] = [to, to, 0, true];
    },
    step(dt: number): number {
      if (quiet) return value;
      for (let left = Math.min(dt, 0.25); left > 0; left -= STEP) {
        const h = Math.min(STEP, left);
        speed += (stiffness * (goal - value) - damping * speed) * h;
        value += speed * h;
      }
      if (Math.abs(value - goal) < 0.001 && Math.abs(speed) < 0.01) [value, speed, quiet] = [goal, 0, true];
      return value;
    },
    get value(): number {
      return value;
    },
    get quiet(): boolean {
      return quiet;
    },
  };
}
export type Spring = ReturnType<typeof createSpring>;
