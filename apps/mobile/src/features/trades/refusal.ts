/** Why something was not possible at a table. Some codes of the server mean something else here than in the rest of the game. */
import { BALANCE } from '@game/core';
import type { Translator } from '@game/i18n';
import { NetError } from '../../contracts/services.ts';
import { problemText } from '../../ui/text/problem.ts';

const { tradesOpen, tradesPerDay } = BALANCE.limits;
/** A server that is tired says "busy", too. */
const TIRED = 503;

/** name = the other one, as people read it. */
export function refusal(t: Translator, error: unknown, name: string): string {
  if (error instanceof NetError && error.status !== TIRED)
    switch (error.code) {
      case 'busy':
        return t('trade.no.busy', { count: tradesOpen });
      case 'dailyCap':
        return t('trade.no.dailyCap', { count: tradesPerDay });
      case 'notReady':
        return t('trade.no.notReady', { name });
      case 'conflict':
        return t('trade.no.taken');
      case 'notFound':
        return t('trade.no.gone');
    }
  return problemText(t, error);
}
