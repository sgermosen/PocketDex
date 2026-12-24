/** Size of the stage in points, for sets that arrange themselves around it. */
import { createStore } from 'zustand/vanilla';
import type { Screen } from './camera/shots.ts';

export const screenStore = createStore<Screen>(() => ({ width: 390, height: 844 }));
