/**
 * Long work in small pieces. The phone has one thread for our code and for the finger of a child, so whatever takes longer than a picture is a
 * generator that pauses all the time: whoever runs it decides how long it goes on before it lets the others in.
 */
export type Steps<T> = Generator<void, T, void>;

/** Everything at once: for tests, tools and small things. */
export function finish<T>(steps: Generator<unknown, T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value as T;
  }
}
