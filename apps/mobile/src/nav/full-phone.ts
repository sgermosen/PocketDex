import { useEffect } from 'react';
import { UNDISTURBED } from '../fx/reactions.ts';
import { noRoom } from '../services/shared/room-left.ts';
import { toast } from '../ui/shell/toasts.ts';
import { useText } from '../ui/text/useText.ts';
import { nav } from './nav.ts';

const AGAIN_MS = 5 * 60_000;
let told = false;

/** A full phone would lose the whole day without a word. A grown-up can help it, so it says so now and then, until something is kept again. */
export function useFullPhone(): void {
  const t = useText();
  useEffect(
    () =>
      noRoom.add((times) => {
        // the game tries again every few seconds, so a note that does not fit now comes a little later by itself
        if (times < 2 || told || UNDISTURBED.has(nav.current)) return;
        told = true;
        setTimeout(() => {
          told = false;
        }, AGAIN_MS);
        toast({ text: t('common.phone.full'), icon: 'storage', key: 'full' });
      }),
    [t],
  );
}
