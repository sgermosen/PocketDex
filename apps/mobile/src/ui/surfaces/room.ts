/** How much space the shell takes away from a screen. The navigation fills it in, Page and ScreenHeader read it. */
import type { ComponentRef, RefObject } from 'react';
import { createContext, useContext, useEffect } from 'react';
import type { Text } from 'react-native';

export interface Room {
  kind: 'full' | 'sheet';
  /** A sheet that always has its whole height, also when its content is short. */
  tall?: boolean;
  /** Height of the HUD below the safe edge. 0 when it is hidden. */
  top: number;
  /** Height of the tab bar including the safe edge. 0 when it is hidden. */
  bottom: number;
  /** The title. Screen readers start there when the screen has come in. */
  heading?: RefObject<ComponentRef<typeof Text> | null>;
  /** The screen hides the 3D picture completely, so the stage may rest. */
  onCover?: (covers: boolean) => void;
}
const RoomContext = createContext<Room>({ kind: 'full', top: 0, bottom: 0 });
export const RoomProvider = RoomContext.Provider;
export const useRoom = (): Room => useContext(RoomContext);

/** What a page without scrolling leaves free below its content: tab bar, safe edge and a little air. <LongList> runs out under it. */
const BelowContext = createContext(0);
export const BelowProvider = BelowContext.Provider;
export const useBelow = (): number => useContext(BelowContext);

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
