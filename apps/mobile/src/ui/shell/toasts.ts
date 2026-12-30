/** Small notes that drop in from above, one after the other. They never cover the next step and never need an answer. */
import { useEffect, useId, useLayoutEffect } from 'react';
import { create } from 'zustand';
import type { PortraitSpecies } from '../game/Portrait.tsx';
import type { IconName } from '../icons/names.ts';

export interface Toast {
  text: string;
  icon?: IconName;
  /** A Brumigo on the note instead of an icon. */
  species?: PortraitSpecies;
  colour?: string;
  /** A note with the same key replaces the older one, for example a number that goes up. */
  key?: string;
  /** Something that happened on the way, and no answer to a touch: it waits while a screen tells everything by itself. */
  news?: boolean;
  onPress?: () => void;
}
export interface WaitingToast extends Toast {
  id: number;
  /** On its way out: it was read, touched, or is not true any more. */
  over?: boolean;
}
/** The rest is dropped: nobody reads ten notes in a row. */
const MOST = 5;

/** seen = the one that lies on the screen. */
export const useToasts = create<{ waiting: WaitingToast[]; seen: number | null }>(() => ({ waiting: [], seen: null }));
let nextId = 1;

export function toast(note: Toast): void {
  useToasts.setState(({ waiting }) => {
    const same = note.key ? waiting.findIndex((one) => one.key === note.key && !one.over) : -1;
    if (same >= 0) return { waiting: waiting.map((one, i) => (i === same ? { ...note, id: one.id } : one)) };
    return waiting.length >= MOST ? { waiting } : { waiting: [...waiting, { ...note, id: nextId++ }] };
  });
}
/** Starts its way out. false = it is on its way already. */
export function sendAway(id: number): boolean {
  const { waiting } = useToasts.getState();
  if (!waiting.some((one) => one.id === id && !one.over)) return false;
  useToasts.setState({ waiting: waiting.map((one) => (one.id === id ? { ...one, over: true } : one)) });
  return true;
}
/** A note that is not true any more never comes, and leaves when it is seen right now. */
export const takeBack = (key: string): void =>
  useToasts.setState(({ waiting, seen }) => ({
    waiting: waiting.flatMap((one) => (one.key !== key ? [one] : one.id === seen ? [{ ...one, over: true }] : [])),
  }));
export const dropToast = (id: number): void =>
  useToasts.setState(({ waiting }) => ({ waiting: waiting.filter((one) => one.id !== id) }));
export const clearToasts = (): void => useToasts.setState({ waiting: [], seen: null });

/** Where the top of a screen ends, one line per screen that knows it. */
export const useNoteLines = create<Record<string, number>>(() => ({}));
/** The lowest line counts: a note covers nobody who is talking. `otherwise` is for screens that say nothing. */
export const noteLine = (lines: Record<string, number>, otherwise: number): number => {
  const all = Object.values(lines);
  return all.length ? Math.max(...all) : otherwise;
};
/** Notes come in below this line, counted in points from the safe edge. 0 = the top is free, null = no wish: they stay below the HUD. */
export function useNotesBelow(points: number | null): void {
  const id = useId();
  useEffect(() => {
    if (points === null) return;
    useNoteLines.setState({ [id]: points });
    return () => useNoteLines.setState(({ [id]: _, ...others }) => others, true);
  }, [id, points]);
}

/** Screens that are in the middle of something great of their own. */
export const useGreatMoments = create<Record<string, true>>(() => ({}));
/** News wait until it is over: no note about a new level lies on the face that has just come out of a pot. An answer to a touch comes at once. */
export function useNewsWait(waits: boolean): void {
  const id = useId();
  useLayoutEffect(() => {
    if (!waits) return;
    useGreatMoments.setState({ [id]: true });
    return () => useGreatMoments.setState(({ [id]: _, ...others }) => others, true);
  }, [id, waits]);
}

export interface Now {
  /** A question lies over everything: nobody can read a note below it. The one that is there already stays and waits. */
  asking: boolean;
  /** The screen in front tells everything by itself. */
  quiet: boolean;
}
export const noteNow = (
  waiting: WaitingToast[],
  seen: number | null,
  { asking, quiet }: Now,
): WaitingToast | undefined => waiting.find((one) => (asking ? one.id === seen : true) && !(quiet && one.news));

/** To notice that there is something new. When others are waiting, the last one was just there. */
const NOTICE = { alone: 1800, others: 600 };
/** A second-grader and a grandmother read aloud at this pace, about two words in a second. */
const PER_LETTER = 85;
/** Long enough to read it aloud together. Others that are waiting shorten the pause, never the reading. */
export const stayFor = (text: string, waiting: number): number =>
  Math.min(12_000, (waiting > 1 ? NOTICE.others : NOTICE.alone) + text.length * PER_LETTER);

/** What a note finds where it comes in. */
export interface NotePlace {
  /** A sheet lies in front: its way back is at the upper left. */
  sheet: boolean;
  /** Keeper, Light and buttons are at the top: ways that are always there and that nobody needs in this very moment. */
  hud: boolean;
  /** A screen that says where its own top ends: most lie over the 3D picture, and their round buttons stand one above the other at the edge of the thumb. */
  stage: boolean;
  /** A keyboard is open, and a sheet stands higher. */
  typing: boolean;
  leftHanded: boolean;
  width: number;
  /** Between the safe edges. */
  height: number;
  /** The text size of the phone. */
  letters: number;
}
/** From here on a note in the middle reaches no button at an edge. */
const WIDE = 600;
/** Below this the round buttons reach up to the notes while somebody waits in front of the family. Large letters make every phone lower. */
const LOW = 750;
const isLow = ({ height, letters }: NotePlace): boolean => height / Math.max(1, letters) < LOW;

/**
 * Where a note comes in. below = under the line where the top of the screen ends. hud = over the HUD: what begins below it belongs to this
 * screen, and somebody may be about to touch it. title = over the name of the page, above the field in which somebody types.
 */
export type NoteSpot = 'below' | 'hud' | 'title' | 'sheet';
export function noteSpot(place: NotePlace): NoteSpot {
  if (place.sheet) return 'sheet';
  if (place.hud) return place.stage && !(place.width < WIDE && isLow(place)) ? 'below' : 'hud';
  return place.typing && !place.stage ? 'title' : 'below';
}

/**
 * free = in the middle. small = there too, in smaller letters. tight = small, and large letters grow only a little. least = they do not grow at
 * all. toLeft and toRight are small as well and leave the buttons at the other edge alone.
 */
export type NoteShape = 'free' | 'small' | 'tight' | 'least' | 'toLeft' | 'toRight';
/** So high may a note be before it touches the way back of the highest sheet that there can be. */
const OVER_A_SHEET = 66;
/** And so high over the HUD: right below it a walk has the button to the campfire. */
const OVER_THE_HUD = 84;
/** Two lines of normal letters. */
const TWO_LINES = 72;

export function noteShape(place: NotePlace, high: Partial<Record<NoteShape, number>>): NoteShape {
  const { stage, typing, leftHanded, width } = place;
  const spot = noteSpot(place);
  const { free = 0, small = 0, tight = 0 } = high;
  if (spot === 'title') return 'toRight';
  if (width >= WIDE) return 'free';
  if (spot === 'sheet') {
    const room = typing ? OVER_A_SHEET - 16 : OVER_A_SHEET;
    return free <= room ? 'free' : small <= room ? 'small' : 'toRight';
  }
  if (spot === 'hud') {
    if (free <= TWO_LINES) return 'free';
    return small <= OVER_THE_HUD ? 'small' : tight <= OVER_THE_HUD ? 'tight' : 'least';
  }
  if (stage && isLow(place)) return leftHanded ? 'toRight' : 'toLeft';
  return free <= TWO_LINES ? 'free' : 'small';
}
