/** Everything after which this phone is empty. Without React; the questions belong to it, because all of them say what happens to the game. */
import { createTranslator } from '@game/i18n';
import { useDevice, useGame, useSession } from '../../state/index.ts';
import { ask, tell } from '../../ui/index.ts';

const words = () => createTranslator(useDevice.getState().locale);
const closeTheDoor = (): void => useDevice.getState().closeParentArea();

/** Sends what is waiting, asks, and signs out. Nobody loses the last walk without knowing it: logout() empties the phone in any case. */
export async function signOut(): Promise<void> {
  const t = words();
  const kid = useSession.getState().role === 'kid';
  await useGame
    .getState()
    .syncNow()
    .catch(() => undefined);
  const { sync } = useGame.getState();
  const safe = sync === 'synced';
  const unsent = sync === 'outdated' ? 'parents.version.unsent' : 'account.out.unsent';
  const yes = await ask({
    title: t(kid ? 'account.kid.ask' : 'account.out.ask'),
    text: safe ? t(kid ? 'account.kid.askText' : 'account.out.text') : t(unsent),
    icon: safe ? 'sign-leave' : 'sign-cloud',
    yes: { label: t('account.out.yes'), icon: 'sign-leave', ...(safe ? {} : { kind: 'danger' }) },
    no: true,
    grownUp: true,
  });
  if (!yes) return;
  await useSession.getState().logout();
  // the welcome is in front now: what is left to say cannot stand on our page
  closeTheDoor();
  await tell({
    title: t('account.out.done'),
    text: t(kid ? 'account.kid.doneText' : 'account.out.doneText'),
    icon: 'envelope',
    grownUp: true,
  });
}

/** A guest has nothing anywhere else, so this is the end of the game on this phone, together with the place of the globe. */
export async function forgetGuest(): Promise<void> {
  const t = words();
  const yes = await ask({
    title: t('account.forget.ask'),
    text: t('account.forget.text'),
    icon: 'sign-trash',
    yes: { label: t('account.forget.yes'), icon: 'sign-trash', kind: 'danger' },
    no: true,
    grownUp: true,
  });
  if (!yes) return;
  await useDevice.getState().removeGlobe();
  await useGame.getState().forget();
  closeTheDoor();
}

/** For whom it was said already. Not on the phone: after a new start the session does not remember it either. */
let toldTo: string | null = null;
/** The account had a game of its own, so the one of this phone stayed outside. It is said once. */
export function tellRefused(): void {
  const { problem, playerId } = useSession.getState();
  if (problem !== 'importRefused' || playerId === toldTo) return;
  toldTo = playerId;
  const t = words();
  void tell({
    title: t('account.refused.title'),
    text: t('problems.importRefused'),
    icon: 'lantern',
    yes: { label: t('account.refused.yes'), icon: 'sign-check' },
    grownUp: true,
  });
}
