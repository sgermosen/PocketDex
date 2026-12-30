import { MINUTE } from '@game/core';
import { createTranslator } from '@game/i18n';
import type { SessionStore } from '../../contracts/state.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useSession } from '../../state/index.ts';
import { ask } from '../../ui/index.ts';

/** Later than this it is another evening, and nobody shall be asked in the middle of a walk. */
const PATIENCE_MS = 15 * MINUTE;

export interface WayBackDeps {
  subscribe(listener: (session: Pick<SessionStore, 'emailVerified'>) => void): () => void;
  now(): number;
  /** Then the next page comes by itself. */
  areRoomsOpen(): boolean;
  lead(): void;
}

/**
 * Our letter is read in another app, and that takes longer than the rooms of the grown-ups stay open while nobody is here. Whoever comes back
 * from there has done everything right, and stands on the globe without a way in sight. So the way comes to them.
 */
export function createWayBack({ subscribe, now, areRoomsOpen, lead }: WayBackDeps): {
  /** From now on somebody may be reading it. */
  wait(): void;
} {
  let until = 0;
  let stop: (() => void) | null = null;
  return {
    wait() {
      until = now() + PATIENCE_MS;
      stop ??= subscribe(({ emailVerified }) => {
        if (!emailVerified) return;
        stop?.();
        stop = null;
        if (now() < until && !areRoomsOpen()) lead();
      });
    },
  };
}

export const wayBack = createWayBack({
  subscribe: (listener) => useSession.subscribe(listener),
  now: () => services.clock.now(),
  areRoomsOpen: () => services.clock.now() < useDevice.getState().parentUntil,
  async lead() {
    const t = createTranslator(useDevice.getState().locale);
    const goesOn = await ask({
      icon: 'phone-pair',
      title: t('pairing.letter.onTitle'),
      text: t('pairing.letter.onText'),
      yes: { label: t('common.button.continue'), icon: 'sign-next' },
      no: true,
    });
    if (goesOn) nav.push('pairPhone');
  },
});
