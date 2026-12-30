export interface HiddenDeps {
  /** Tells the phone. Answers when it has done it. */
  set(on: boolean): Promise<unknown>;
  /** Answers when nothing of what was drawn until now can be seen any more, also not in the list of open apps. */
  gone(): Promise<void>;
}

/**
 * Hides the window as long as something secret is in it: from before it is drawn until after it has gone. The end is the difficult part. Android
 * takes the picture for its list of open apps while the app goes away, and in just that time it draws nothing new. A page that covers itself then is
 * covered only in our own books: in the window its secret is still there until somebody comes back.
 */
export function createHidden({ set, gone }: HiddenDeps) {
  const wishes = new Set<symbol>();
  let on = false;

  return {
    wish() {
      const mine = Symbol();
      wishes.add(mine);
      on = true;
      return {
        /** Now it may be drawn. Everybody asks the phone anew: an answer from before may have been about a window that is no longer there. */
        done: set(true),
        async end(): Promise<void> {
          wishes.delete(mine);
          await gone();
          // somebody may have opened it again in the meantime, and two may have waited here
          if (wishes.size > 0 || !on) return;
          on = false;
          await set(false);
        },
      };
    },
  };
}
