import type { ScreenTable } from '../../contracts/nav.ts';
import { AlbumScreen } from './AlbumScreen.tsx';
import { SpeciesScreen } from './SpeciesScreen.tsx';

export const screens = {
  album: { component: AlbumScreen, presentation: 'full', tab: 'album' },
  species: { component: SpeciesScreen, presentation: 'sheet' },
} satisfies ScreenTable;
