/** The one navigation of the app, connected to the grown-up question. */
import { createTranslator } from '@game/i18n';
import type { ScreenTable } from '../contracts/nav.ts';
import { services } from '../services/index.ts';
import { useDevice } from '../state/index.ts';
import { feel } from '../ui/feel.ts';
import { tell } from '../ui/surfaces/Dialog.tsx';
import { createNav } from './create.ts';
import { createOnce } from './once.ts';
import { createOutside } from './outside.ts';
import { alive } from './stack.ts';

let screens: ScreenTable = {};
/** Called once by App.tsx with the table of src/features/index.ts. */
export const connectScreens = (table: ScreenTable): void => {
  screens = table;
};

/** true = a grown-up has just agreed, or the parent area is still open. */
export function askGrownUp(): Promise<boolean> {
  const device = useDevice.getState();
  return device.askGrownUp(createTranslator(device.locale)('common.error.parentOnly'));
}

const made = createNav({
  table: () => screens,
  allow: askGrownUp,
  missing: (id) => {
    feel.softNo();
    if (__DEV__) console.warn(`No screen "${id}" in src/features/index.ts yet`);
  },
});

/** Opens screens from anywhere: nav.push('species', { id }). Same object in and outside of components. */
export const { nav, store: navStore, moves } = made;

/** Is a page of the grown-ups open? */
export const grownUpsInside = (): boolean => alive(navStore.getState().stack).some((one) => one.grownUp);

/** For one button on a page that everybody can open: asks every time, and the door is closed again behind the answer. */
export const askOnce = createOnce({
  inside: grownUpsInside,
  ask: askGrownUp,
  close: () => useDevice.getState().closeParentArea(),
});

/** Leaves the app for a page (https:) or a new letter (mailto:), after a grown-up has agreed. */
export const openOutside = createOutside({
  ask: askOnce,
  open: (url) => services.device.openLink(url),
  show: (address) =>
    tell({
      title: createTranslator(useDevice.getState().locale)('shell.outside.title'),
      text: address,
      grownUp: true,
    }),
  refuse: (url) => {
    if (__DEV__) console.warn(`Only https: and mailto: may leave the app, not "${url}"`);
  },
});
