/** A short choreography: a list of beats, each with its time in seconds. Starting a new one forgets the old one. Pure. */
export type Beat = [at: number, run: () => void];

export function createTimeline() {
  let beats: Beat[] = [];
  let time = 0;
  return {
    play(list: readonly Beat[]): void {
      beats = [...list].sort((a, b) => a[0] - b[0]);
      time = 0;
    },
    stop(): void {
      beats = [];
    },
    step(dt: number): void {
      if (beats.length === 0) return;
      time += dt;
      while (beats.length > 0 && beats[0]![0] <= time) beats.shift()![1]();
    },
    get busy(): boolean {
      return beats.length > 0;
    },
  };
}
export type Timeline = ReturnType<typeof createTimeline>;

/** A number that travels from one value to another in a given time, softly at both ends. */
export function createRamp(first: number) {
  let [from, to, long, t] = [first, first, 0, 0];
  const now = (): number => {
    if (t >= long) return to;
    const x = t / long;
    return from + (to - from) * x * x * (3 - 2 * x);
  };
  return {
    go(value: number, seconds: number): void {
      [from, to, long, t] = [now(), value, seconds, 0];
    },
    set(value: number): void {
      [from, to, long, t] = [value, value, 0, 0];
    },
    step(dt: number): number {
      t += dt;
      return now();
    },
    get value(): number {
      return now();
    },
  };
}
export type Ramp = ReturnType<typeof createRamp>;
