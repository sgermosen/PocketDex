/** After a start that did not work: what may be wrong with the phone itself, and the way out that only a grown-up can take. */
import { pickLocale } from '@game/i18n';
import { reloadAppAsync } from 'expo';
import { useEffect, useState } from 'react';
import { services } from '../services/index.ts';
import { SECURE } from '../services/shared/keys.ts';
import { startOver } from '../state/fresh-installation.ts';
import { useDevice } from '../state/index.ts';

/** keepsNothing: it is full, or its storage is broken. shut: it does not hand out the keys to the vault. */
export type PhoneTrouble = 'keepsNothing' | 'shut';

const fails = (job: Promise<unknown>): Promise<boolean> =>
  job.then(
    () => false,
    () => true,
  );
/** null = everything answers by now, and another try is enough. */
async function lookAtPhone(): Promise<PhoneTrouble | null> {
  if (await fails(services.local.set('check', true))) return 'keepsNothing';
  if (await fails(Promise.all([SECURE.session, SECURE.globe].map((key) => services.secure.get(key))))) return 'shut';
  return null;
}

export function usePhoneTrouble(wanted: boolean): PhoneTrouble | null {
  const [trouble, setTrouble] = useState<PhoneTrouble | null>(null);
  useEffect(() => {
    if (!wanted) return;
    // perhaps nobody has come as far as the settings, but the phone knows which language is spoken here
    if (useDevice.getState().settings.locale === 'auto')
      useDevice.setState({ locale: pickLocale(services.device.locales()) });
    void lookAtPhone().then(setTrouble);
  }, [wanted]);
  return trouble;
}

/** Signed out and without a place for the globe, but with the game. A child must not do that, whatever this phone knows about its owner by now. */
export async function setUpAgain(reason: string): Promise<void> {
  if (!(await services.device.confirmGrownUp(reason, { question: true }))) return;
  await startOver(services.local);
  await reloadAppAsync();
}
