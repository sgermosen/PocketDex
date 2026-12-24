/** Work that goes on after the reply was sent. Tests and the shutdown wait for it. */
export class Background {
  private readonly running = new Set<Promise<void>>();
  private readonly onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void) {
    this.onError = onError;
  }

  run(work: () => Promise<unknown>): void {
    const task = work()
      .then(() => {}, this.onError)
      .finally(() => this.running.delete(task));
    this.running.add(task);
  }

  async idle(): Promise<void> {
    while (this.running.size) await Promise.all(this.running);
  }
}
