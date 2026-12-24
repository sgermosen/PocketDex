/** There is no map for this tile right now. The app then shows its calm meadow instead. */
export class AtlasUnavailable extends Error {
  /** Seconds after which asking again makes sense. undefined: only when somebody has added the map. */
  readonly retryAfterS: number | undefined;

  constructor(message: string, retryAfterS?: number) {
    super(message);
    this.name = 'AtlasUnavailable';
    this.retryAfterS = retryAfterS;
  }
}

/**
 * Tells the people who run the server that something needs their attention. The text never names a tile: together with
 * the time it could show from where somebody is playing.
 */
export type Report = (level: 'warning' | 'error', message: string) => void;
