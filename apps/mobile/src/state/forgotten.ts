/**
 * "New password": our letter, and the way back from it. Three pages offer it: the login, the invitation of another grown-up, and the way out.
 * Not in index.ts, because it asks questions, and nav/ and ui/ know the stores.
 */
import { HOUR } from '@game/core';
import { createTranslator } from '@game/i18n';
import { grownUpsInside } from '../nav/index.ts';
import { services } from '../services/index.ts';
import { ask, tell } from '../ui/index.ts';
import { useDevice, useSession } from './index.ts';
import { createWayBack } from './way-back.ts';

const words = () => createTranslator(useDevice.getState().locale);

const wayBack = createWayBack({
  follow: useSession.subscribe,
  // a new password ends every session of this grown-up, also the one on the phone that has asked for it
  done: ({ problem }) => problem === 'expired',
  now: () => services.clock.now(),
  // so long the link in the letter works
  patienceMs: HOUR,
  inside: grownUpsInside,
  async lead(goOn) {
    const t = words();
    const yes = await ask({
      title: t('account.login.backTitle'),
      text: t('account.login.backText'),
      icon: 'lantern',
      yes: { label: t('account.login.go') },
      no: true,
      grownUp: true,
    });
    if (yes) goOn();
  },
});

/**
 * Sends the letter, or rejects with the reason of the server. goOn is for whoever is signed in: it opens what they were about to do, once the new
 * password has signed out this phone and the rooms of the grown-ups were closed meanwhile.
 */
export async function askForNewPassword(email: string, goOn?: () => void): Promise<void> {
  await services.net.call('POST /v1/auth/forgot', { body: { email } });
  if (goOn) wayBack.wait(goOn);
}

/** Never that the letter is there: nobody here knows it, and the server does not even say whether it knows the address. */
export const tellAboutLetter = (text: string): Promise<void> =>
  tell({ title: words()('account.login.forgotTitle'), text, icon: 'envelope', grownUp: true });
