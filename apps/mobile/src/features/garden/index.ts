import type { ScreenTable } from '../../contracts/nav.ts';
import { GardenScreen } from './GardenScreen.tsx';

export const screens = {
  garden: { component: GardenScreen, presentation: 'full', tab: 'garden', hud: 'thread' },
} satisfies ScreenTable;
