/** Where the shell and the stage put their handles, so that automated tests can use them. Unused in release builds. */
import type { RealmTheme } from '@game/core';
import { create } from 'zustand';
import type { Nav } from '../contracts/nav.ts';
import type { StageApi } from '../contracts/stage.ts';

export const debugTargets: {
  /** Set by the navigation when it is mounted. */
  nav?: Nav;
  /** Set by the stage when it is mounted. */
  stage?: StageApi;
} = {};

export type Air = RealmTheme['particles'] | 'none';
/** What floats in the air of a scene instead of the weather of its globe. null = the globe decides. */
export const useDebugWeather = create<{ air: Air | null }>()(() => ({ air: null }));
