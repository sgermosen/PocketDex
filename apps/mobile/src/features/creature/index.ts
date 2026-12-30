import type { ScreenTable } from '../../contracts/nav.ts';
import { CreatureScreen } from './CreatureScreen.tsx';
import { GlowUpScreen } from './GlowUpScreen.tsx';

export const screens = {
  creature: { component: CreatureScreen, presentation: 'full', hud: 'thread' },
  glowUp: { component: GlowUpScreen, presentation: 'full', holds: true },
} satisfies ScreenTable;
