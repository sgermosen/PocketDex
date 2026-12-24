/** The language that this phone speaks right now, for the few texts that services show themselves. */
import type { Translator } from '@game/i18n';
import { createTranslator } from '@game/i18n';

let translator = createTranslator('en');

/** Called by useDevice at the start and whenever somebody chooses another language. */
export function speak(locale: string): void {
  translator = createTranslator(locale);
}
export const texts = (): Translator => translator;
