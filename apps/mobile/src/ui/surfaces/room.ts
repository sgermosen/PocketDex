/** How much space the shell takes away from a screen. The navigation fills it in, Page reads it. */
import { createContext, useContext } from 'react';

export interface Room {
  kind: 'full' | 'sheet';
  /** Height of the HUD below the safe edge. 0 when it is hidden. */
  top: number;
  /** Height of the tab bar including the safe edge. 0 when it is hidden. */
  bottom: number;
}
const RoomContext = createContext<Room>({ kind: 'full', top: 0, bottom: 0 });
export const RoomProvider = RoomContext.Provider;
export const useRoom = (): Room => useContext(RoomContext);
