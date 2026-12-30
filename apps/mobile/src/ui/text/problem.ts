/**
 * What went wrong, in the words of whoever holds the phone. The codes of the server and their English messages are for developers and
 * never reach a screen.
 */
import type { Result } from '@game/core';
import { DAY, MINUTE } from '@game/core';
import type { TextKey, Translator } from '@game/i18n';
import brand from '../../../../../brand.json';
import { NetError } from '../../contracts/services.ts';

/** The server tells these apart. For a family they mean the same, and there is one thing to do. */
const SAME: Readonly<Record<string, string>> = {
  clock: 'clockWrong',
  expired: 'session',
  alreadyImported: 'importRefused',
  receiptUsed: 'receiptRefused',
  signature: 'notGenuine',
  replay: 'notGenuine',
  integrity: 'notGenuine',
  challenge: 'notGenuine',
  work: 'notGenuine',
};
/** The server or the way there has stumbled. Nobody in front of the phone can do more about it than try again. */
const STUMBLED = /^(?:http5\d\d|internal|badReply|tooLarge|privacy)$/;

type Words = Extract<TextKey, `problems.${string}` | `common.error.${string}` | 'common.network.problem'>;

/**
 * Takes what `services.net.call` has thrown, what `run` has answered, or only a code such as `useSession().problem` or 'guest'.
 *   catch (error) { toast({ text: problemText(t, error) }); }
 */
export function problemText(t: Translator, error: unknown): string {
  const { code, status, retryAfter, byRules } = read(error);
  // the rules know "busy" as well: one thing at a time, and there is nothing to wait for
  const ours = byRules || (code === 'busy' && status !== 503);
  const keys = [
    ...(ours ? [] : [`problems.${SAME[code] ?? code}`]),
    `common.error.${code}`,
    ...(STUMBLED.test(code) ? ['common.network.problem'] : []),
  ];
  const key = keys.find((one): one is Words => t.has(one)) ?? 'common.error.unknown';
  return t(key, { time: wait(t, retryAfter), email: brand.supportEmail });
}

/** Not when this app is too old for our server: that takes a grown-up, a store and some minutes, and a button that never helps is worse than none. */
export const helpsToTryAgain = (error: unknown): boolean => read(error).code !== 'outdated';

interface Refusal {
  code: string;
  status?: number;
  retryAfter?: number | undefined;
  /** The rules on this phone have said no, nobody has asked the server. */
  byRules?: true;
}

function read(error: unknown): Refusal {
  if (typeof error === 'string') return { code: error };
  if (error instanceof NetError) return error;
  if (isRefused(error)) return { code: error.error, byRules: true };
  return { code: 'unknown' };
}

const isRefused = (error: unknown): error is Extract<Result, { ok: false }> =>
  typeof error === 'object' && error !== null && 'ok' in error && error.ok === false && 'error' in error;

/** Nobody counts seconds, and nobody understands "168 h". */
function wait(t: Translator, seconds = 0): string {
  const ms = seconds * 1000;
  if (ms < MINUTE) return t('problems.moment');
  return ms < 2 * DAY ? t.duration(ms) : t('common.count.days', { count: Math.ceil(ms / DAY) });
}
