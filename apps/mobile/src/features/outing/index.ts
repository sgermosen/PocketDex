import type { ScreenTable } from '../../contracts/nav.ts';
import { CampfireScreen } from './Campfire.tsx';
import { HandshakeScreen } from './Handshake.tsx';

/** Every walk begins with two thumbs and ends at the campfire. */
export const screens = {
  handshake: { component: HandshakeScreen, presentation: 'full', holds: true },
  campfire: { component: CampfireScreen, presentation: 'full' },
} satisfies ScreenTable;
