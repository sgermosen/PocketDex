/** The one navigation of the app, connected to the grown-up question. */
import { createTranslator } from '@game/i18n';
import type { ScreenTable } from '../contracts/nav.ts';
import { useDevice } from '../state/index.ts';
import { feel } from '../ui/feel.ts';
import { createNav } from './create.ts';

let screens: ScreenTable = {};
/** Called once by App.tsx with the table of src/features/index.ts. */
export const connectScreens = (table: ScreenTable): void => {
  screens = table;
};

/** true = a grown-up has just agreed, or the parent area is still open. */
export function askGrownUp(): Promise<boolean> {
  const device = useDevice.getState();
  return device.askGrownUp(createTranslator(device.locale)('common.button.askGrownUp'));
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
