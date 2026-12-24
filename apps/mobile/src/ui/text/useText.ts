import type { Translator } from '@game/i18n';
import { createTranslator } from '@game/i18n';
import { useMemo } from 'react';
import { useTheme } from '../theme/theme.tsx';

/** The texts in the language of this phone: const t = useText(); t('common.button.ok'). */
export const useText = (): Translator => createTranslator(useTheme().language);

export type ShellText = (key: string, params?: Record<string, string | number>) => string;
/** Texts of the area "shell" (tab bar, HUD, notes), for keys that are put together at run time. */
export const shellText =
  (t: Translator): ShellText =>
  (key, params) =>
    (t as unknown as ShellText)(`shell.${key}`, params);
export const useShellText = (): ShellText => {
  const t = useText();
  return useMemo(() => shellText(t), [t]);
};
