/** How quickly the camera of a set flies, and how hard things are pushed. Whoever wants it calm gets the same answers, smaller and slower. Pure. */
export interface Moves {
  /** Half-lives of the way of the camera in seconds: when the curtain opens, and to every other view. */
  comeIn: number;
  follow: number;
  /** Pushes: a friend that was touched, one in a warm wind, a thing that was touched. */
  hop: number;
  wind: number;
  bounce: number;
}
const LIVELY: Moves = { comeIn: 0.34, follow: 0.2, hop: 4.5, wind: 170, bounce: 3.4 };
const CALM: Moves = { comeIn: 0.7, follow: 0.42, hop: 2, wind: 60, bounce: 1.5 };

export const movesOf = (calm: boolean): Moves => (calm ? CALM : LIVELY);
