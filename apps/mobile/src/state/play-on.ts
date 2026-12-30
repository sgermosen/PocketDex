/** The way on for a phone whose account is gone. Not in index.ts, because it asks questions, and nav/ and ui/ know the stores. */
import { createTranslator } from '@game/i18n';
import { askOnce, nav } from '../nav/index.ts';
import { ask, problemText, toast } from '../ui/index.ts';
import { useDevice, useSession } from './index.ts';

/**
 * One honest sentence, then a grown-up, then the game goes on without the account. Two pages offer it: `account` and the kitchen table.
 * Whoever plays goes back to the globe, because there everybody is who has stayed.
 */
export async function playOnHere(): Promise<void> {
  const t = createTranslator(useDevice.getState().locale);
  const yes = await ask({
    title: t('account.again.playOnAsk'),
    text: t('account.again.playOnText'),
    icon: 'lantern',
    yes: { label: t('account.again.playOnYes'), icon: 'walk' },
    no: true,
  });
  if (!yes || !(await askOnce())) return;
  // while somebody was looking for the grown-up, the phone may have come back to the table
  if (useSession.getState().problem !== 'expired') return;
  try {
    await useSession.getState().playOn();
  } catch (error) {
    // nothing was lost, and the same button does it again
    toast({ text: problemText(t, error), key: 'refused' });
    return;
  }
  useDevice.getState().closeParentArea();
  nav.reset('globe');
  toast({ text: t('account.again.playOnDone'), icon: 'lantern', key: 'account' });
}
