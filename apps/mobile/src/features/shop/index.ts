import type { ScreenTable } from '../../contracts/nav.ts';
import { ShopScreen } from './ShopScreen.tsx';

export const screens = {
  shop: { component: ShopScreen, presentation: 'full', hud: true },
} satisfies ScreenTable;
