import type { ScreenTable } from '../../contracts/nav.ts';
import { PhotoScreen } from './PhotoScreen.tsx';

/** Friends in front of a globe, with stickers and a frame. The garden and the page of a friend lead here. */
export const screens = {
  photo: { component: PhotoScreen, presentation: 'full' },
} satisfies ScreenTable;
