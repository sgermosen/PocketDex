export interface OnceDeps {
  /** Is a page of the grown-ups open? */
  inside(): boolean;
  /** true = a grown-up has just agreed, or their rooms are still open. */
  ask(): Promise<boolean>;
  /** Closes the rooms, and every open page of theirs with them. */
  close(): void;
}

/**
 * One yes for one thing. A yes opens the rooms of the grown-ups for five minutes, which is right for whoever goes in. Behind a single button on a
 * page for everybody the child has the phone back after five seconds, so the door is closed before the question and again behind the answer.
 */
export function createOnce({ inside, ask, close }: OnceDeps): () => Promise<boolean> {
  let asking = false;
  return async () => {
    // whoever is inside has agreed already, and closing would throw them out
    if (inside()) return ask();
    // a second tap comes before the question does: the one yes belongs to the first
    if (asking) return false;
    asking = true;
    close();
    try {
      return await ask();
    } finally {
      asking = false;
      close();
    }
  };
}
