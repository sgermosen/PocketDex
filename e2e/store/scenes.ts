/**
 * The film of docs/store/PICTURES.md 3 as data: eight scenes, how long each of them lasts and which shots they are cut from. The words are not
 * here, they stand in the boxes `both.overlays` of the listing. How a shot is played is in film.film.ts. Pure, no browser.
 */

import { pauseFor } from '../../apps/mobile/src/meet/pace.ts';
import { boxes } from '../../docs/store/boxes.ts';

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

/** What is played in one go, without a cut. One machine plays one of them. */
export const PLAYS = {
  /** Somebody in the Mist, then its three faces. */
  meeting: ['mist', 'feel'],
  street: ['street'],
  /** The last charm, and what it does. */
  charm: ['choose', 'answer'],
  /** Two fingers, one second of silence, and the colours. */
  ribbon: ['ribbon'],
  garden: ['garden'],
  campfire: ['campfire'],
} as const;
export type Play = keyof typeof PLAYS;
export type ShotName = (typeof PLAYS)[Play][number];

export interface Piece {
  shot: ShotName;
  seconds: number;
}
export interface Scene {
  pieces: readonly Piece[];
}
/** In the order of the lines. A shot in two scenes that follow each other goes on without a cut: only the line changes. */
export const SCENES: readonly Scene[] = [
  { pieces: [{ shot: 'mist', seconds: 2.4 }] },
  { pieces: [{ shot: 'street', seconds: 3.4 }] },
  { pieces: [{ shot: 'feel', seconds: 3.2 }] },
  {
    pieces: [
      { shot: 'choose', seconds: 1.4 },
      { shot: 'answer', seconds: 2 },
    ],
  },
  { pieces: [{ shot: 'ribbon', seconds: 2.9 }] },
  { pieces: [{ shot: 'ribbon', seconds: 4 }] },
  { pieces: [{ shot: 'garden', seconds: 2.9 }] },
  { pieces: [{ shot: 'campfire', seconds: 2.8 }] },
];
export const SECONDS = 25;
/** The picture for the page of the store. In the middle of the colours. */
export const STILL_AT = 17.6;
/** One picture becomes the next one. No zoom, no flash. */
export const FADE = 0.3;

export interface Cut {
  scene: number;
  shot: ShotName;
  /** Seconds of the film. */
  from: number;
  to: number;
  /** Seconds of the shot at `from`. Every shot begins half a fade before its first cut. */
  at: number;
}
export function cutsOf(scenes: readonly Scene[] = SCENES): Cut[] {
  const cuts: Cut[] = [];
  let time = 0;
  for (const [scene, { pieces }] of scenes.entries())
    for (const { shot, seconds } of pieces) {
      const last = cuts.at(-1);
      const at = last?.shot === shot ? last.at + last.to - last.from : FADE / 2;
      cuts.push({ scene, shot, from: time, to: round(time + seconds), at: round(at) });
      time = round(time + seconds);
    }
  return cuts;
}
const round = (seconds: number): number => Math.round(seconds * 1000) / 1000;

/** So long a shot is filmed: its pieces, and half a fade on both sides. */
export const lengthOf = (shot: ShotName, scenes: readonly Scene[] = SCENES): number =>
  round(
    FADE +
      scenes
        .flatMap(({ pieces }) => pieces)
        .filter((piece) => piece.shot === shot)
        .reduce((sum, { seconds }) => sum + seconds, 0),
  );

/** The lines, one for each scene. */
export function linesOf(language: Language): string[] {
  const lines = (boxes(`LISTING_${language.toUpperCase()}.md`).get('both.overlays') ?? '').split('\n');
  if (lines.length !== SCENES.length || lines.some((line) => !line.trim()))
    throw new Error(`both.overlays (${language}) has ${lines.length} lines, and the film has ${SCENES.length} scenes`);
  return lines;
}
/** Seconds in which a second-grader and a grandmother read this line aloud. The game waits as long. */
export const readingTime = (line: string): number => pauseFor(line) / 1000;
