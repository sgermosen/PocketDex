import type { ScreenTable } from '../../contracts/nav.ts';
import { StoryScreen } from './StoryScreen.tsx';

/** Nana Mira's globes tell what happens in them. Opened from the journey and at the campfire, never by itself. */
export const screens = {
  story: { component: StoryScreen, presentation: 'full' },
} satisfies ScreenTable;
