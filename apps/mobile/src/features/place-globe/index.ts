/** A grown-up places the globe on a map. The place never leaves this phone. */
import type { ScreenTable } from '../../contracts/nav.ts';
import { PlaceGlobeScreen } from './PlaceGlobeScreen.tsx';

export const screens = {
  placeGlobe: { component: PlaceGlobeScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
