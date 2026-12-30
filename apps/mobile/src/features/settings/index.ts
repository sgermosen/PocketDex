/** Settings, the texts of docs/legal and the credits. None of them needs a grown-up: they are the page of everybody. */
import type { ScreenTable } from '../../contracts/nav.ts';
import { CreditsScreen } from './CreditsScreen.tsx';
import { LegalScreen } from './LegalScreen.tsx';
import { SettingsScreen } from './SettingsScreen.tsx';

export const screens = {
  settings: { component: SettingsScreen, presentation: 'sheet', tall: true },
  credits: { component: CreditsScreen, presentation: 'full' },
  legal: { component: LegalScreen, presentation: 'full' },
} satisfies ScreenTable;
