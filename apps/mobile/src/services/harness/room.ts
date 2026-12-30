/** The pretend phone, and the room around it: what its camera would see. Changed by __game.room(...), shown by stage/ar/PretendRoom.tsx. */

import { createStore } from 'zustand/vanilla';
import type { DeviceService } from '../../contracts/services.ts';

type DevicePlatform = DeviceService['platform'];

export interface PretendRoom {
  /** What kind of phone it says it is. Only Android needs the service of Google. */
  phone: DevicePlatform;
  /** The version of the game on it. 0.0.0 = a test build, which is never too old. Our server is not told: its requests go out as before. */
  version: string;
  /** Can this phone do it at all? Without a wish of a test: no, like most phones. */
  support: 'full' | 'none';
  /** Does it find the floor, and the table? */
  floor: boolean;
  table: boolean;
  /** As the phone measures it: 1000 = a normal room, 100 = a lamp far away. */
  light: number;
  /** What the phone says about its own eyes. */
  sight: 'good' | 'fast' | 'bare' | 'dark' | 'none';
}

export const pretendRoom = createStore<PretendRoom>(() => ({
  phone: 'web',
  version: '0.0.0',
  support: 'none',
  floor: true,
  table: true,
  light: 1000,
  sight: 'good',
}));
