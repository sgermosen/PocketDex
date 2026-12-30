/** Where the shell puts its handle, so that automated tests can use it. Unused in release builds. */
import type { RealmTheme } from '@game/core';
import { create } from 'zustand';
import type { ScreenTable } from '../contracts/nav.ts';
import type { Navigator } from '../nav/create.ts';

export const debugTargets: {
  /** Set by the navigation when it is mounted. */
  nav?: Navigator;
  /** Every screen that this build has. Set together with it. */
  screens?: ScreenTable;
} = {};

export type Air = RealmTheme['particles'] | 'none';
/** What floats in the air of a scene instead of the weather of its globe. null = the globe decides. */
export const useDebugWeather = create<{ air: Air | null }>()(() => ({ air: null }));
