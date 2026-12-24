import type { ScreenTable } from '../../contracts/nav.ts';
import { GalleryScreen } from './Gallery.tsx';

/** Development and harness only: nav.push('gallery', { page: 'effects/mist' }). */
export const screens = {
  gallery: { component: GalleryScreen, presentation: 'full', hud: false },
} satisfies ScreenTable;
