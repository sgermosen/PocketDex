import type { ScreenTable } from '../../contracts/nav.ts';
import { WelcomeScreen } from './WelcomeScreen.tsx';

/** The first five minutes. App.tsx opens it while nobody has gone through its door yet. */
export const screens = {
  welcome: { component: WelcomeScreen, presentation: 'full' },
} satisfies ScreenTable;
