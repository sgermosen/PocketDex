import type { Translator } from '@game/i18n';

type Known = `together.problem.${'code' | 'forbidden' | 'full' | 'slowDown' | 'notReady' | 'notFound' | 'invalid'}`;

/** What the server has said no to, in the words of a table. A code that nobody knows here is the postman's trouble. */
export function refusalText(t: Translator, code: string): string {
  const key = `together.problem.${code}`;
  return t.has(key) ? t(key as Known) : t('common.network.problem');
}
