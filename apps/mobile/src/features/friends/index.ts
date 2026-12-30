import type { ScreenTable } from '../../contracts/nav.ts';
import { FriendsScreen } from './FriendsScreen.tsx';
import { GiftsScreen } from './GiftsScreen.tsx';

export const screens = {
  friends: { component: FriendsScreen, presentation: 'full' },
  gifts: { component: GiftsScreen, presentation: 'sheet', tall: true },
} satisfies ScreenTable;
