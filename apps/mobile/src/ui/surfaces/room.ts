/** How much space the shell takes away from a screen. The navigation fills it in, Page and ScreenHeader read it. */
import type { ComponentRef, RefObject } from 'react';
import { createContext, useContext, useEffect } from 'react';
import type { Text } from 'react-native';

/** So long the reader of the phone waits until what has just opened lies still, and then begins at its title. */
export const BEGINS_MS = 380;

export interface Room {
  kind: 'full' | 'sheet';
  /** A sheet that always has its whole height, also when its content is short. */
  tall?: boolean;
  /** Height of the HUD below the safe edge. 0 when it is hidden. */
  top: number;
  /** Height of the tab bar including the safe edge. 0 when it is hidden. */
  bottom: number;
  /** Asked in the moment of a touch: the glass shows a screen a little longer than it is open, and a quick finger reaches it again. */
  inFront?: () => boolean;
  /** The same for the ear: no question lies above it either. */
  isHeard?: () => boolean;
  /** The screen has come in, and the reader of the phone has found its title: what appears from now on is news (ui/text/live.ts). */
  stands?: () => boolean;
  /** Another page has come on the same screen: the reader begins at its title again. */
  onPage?: () => void;
  /** The title. Screen readers start there when the screen has come in. */
  heading?: RefObject<ComponentRef<typeof Text> | null>;
  /** The screen hides the 3D picture completely, so the stage may rest. */
  onCover?: (covers: boolean) => void;
}
const RoomContext = createContext<Room>({ kind: 'full', top: 0, bottom: 0 });
export const RoomProvider = RoomContext.Provider;
export const useRoom = (): Room => useContext(RoomContext);

/** The ref for the title of a page. A screen of several pages has a new one with each of them, and otherwise nobody would hear that they have gone on. */
export function useHeading(title: string): Room['heading'] {
  const { heading, onPage } = useRoom();
  // biome-ignore lint/correctness/useExhaustiveDependencies: another title is another page
  useEffect(() => onPage?.(), [title, onPage]);
  return heading;
}

/** What a <LongList> has to know about its page. */
export interface AroundList {
  /** Free points below the content: tab bar, safe edge and a little air. The list runs out under them. */
  below: number;
  /** It lies on paper, not over the 3D picture. */
  paper: boolean;
  /** It ends above the next step, and nothing hides what is cut in half there. */
  footer: boolean;
}
const AroundListContext = createContext<AroundList>({ below: 0, paper: false, footer: false });
export const AroundListProvider = AroundListContext.Provider;
export const useAroundList = (): AroundList => useContext(AroundListContext);

/** For screens that paint their own opaque background. Page ground="paper" does it by itself. */
export function useCoversStage(covers = true): void {
  const { kind, onCover } = useRoom();
  const on = covers && kind === 'full';
  useEffect(() => {
    if (!on) return;
    onCover?.(true);
    return () => onCover?.(false);
  }, [on, onCover]);
}
