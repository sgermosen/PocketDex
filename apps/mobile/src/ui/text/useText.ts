import type { Translator } from '@game/i18n';
import { createTranslator } from '@game/i18n';
import { useTheme } from '../theme/theme.tsx';

/** The texts in the language of this phone: const t = useText(); t('common.button.ok'). */
export const useText = (): Translator => createTranslator(useTheme().language);
