import { useEffect } from 'react';
import { noRoom } from '../services/shared/room-left.ts';
import { toast } from '../ui/shell/toasts.ts';
import { useText } from '../ui/text/useText.ts';

const AGAIN_MS = 5 * 60_000;
let toldAt = Number.NEGATIVE_INFINITY;

/** A full phone would lose the whole day without a word. A grown-up can help it, so it says so now and then, until something is kept again. */
export function useFullPhone(): void {
  const t = useText();
  useEffect(
    () =>
      noRoom.add((times) => {
        if (times < 2 || Date.now() - toldAt < AGAIN_MS) return;
        toldAt = Date.now();
        toast({ text: t('common.phone.full'), icon: 'storage', key: 'full' });
      }),
    [t],
  );
}
