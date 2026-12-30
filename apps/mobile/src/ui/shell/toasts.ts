/** Small notes that drop in from above, one after the other. They never cover the next step and never need an answer. */
import { useEffect, useId } from 'react';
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
  onPress?: () => void;
}
export interface WaitingToast extends Toast {
  id: number;
}
/** The rest is dropped: nobody reads ten notes in a row. */
const MOST = 5;

export const useToasts = create<{ waiting: WaitingToast[] }>(() => ({ waiting: [] }));
let nextId = 1;

export function toast(note: Toast): void {
  useToasts.setState(({ waiting }) => {
    const same = note.key ? waiting.findIndex((one) => one.key === note.key) : -1;
    if (same >= 0) return { waiting: waiting.map((one, i) => (i === same ? { ...note, id: one.id } : one)) };
    return waiting.length >= MOST ? { waiting } : { waiting: [...waiting, { ...note, id: nextId++ }] };
  });
}
export const dropToast = (id: number): void =>
  useToasts.setState(({ waiting }) => ({ waiting: waiting.filter((one) => one.id !== id) }));
export const clearToasts = (): void => useToasts.setState({ waiting: [] });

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

/** Long enough to read it aloud together, shorter when others are waiting. */
export const stayFor = (text: string, waiting: number): number =>
  Math.min(6500, (1500 + text.length * 62) * (waiting > 1 ? 0.7 : 1));

export type NoteShape = 'free' | 'small' | 'beside';
/** Points above the way back of the highest sheet that there can be. */
const OVER_A_SHEET = 66;
/** From here on a note in the middle reaches neither of the two corners. */
const WIDE = 600;
/** How high a note may be before it touches the way back. A sheet with a keyboard under it begins still higher. */
export const roomAbove = ({ sheet, typing, width }: { sheet: boolean; typing: boolean; width: number }): number =>
  !sheet || width >= WIDE ? Number.POSITIVE_INFINITY : typing ? OVER_A_SHEET - 16 : OVER_A_SHEET;
/** A note that is too high for its room first takes smaller letters, and then it begins right of the way back. */
export const noteShape = (room: number, high: Partial<Record<NoteShape, number>>): NoteShape =>
  (high.free ?? 0) <= room ? 'free' : (high.small ?? 0) <= room ? 'small' : 'beside';
