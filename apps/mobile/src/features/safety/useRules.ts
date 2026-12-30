import type { SafetySettings } from '@game/core';
import { createTranslator } from '@game/i18n';
import { useState } from 'react';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { useDevice, useGame, useSession } from '../../state/index.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { feel, problemText, toast } from '../../ui/index.ts';
import type { Patch, RuleBook } from './rule-book.ts';
import { createLane, createRuleBook, wishedCap, withWishes } from './rule-book.ts';
import type { KidBand } from './rules.ts';

/** For the whole app: also a page that was closed and opened again waits until its last change has arrived. */
const lane = createLane();

function refused(error: unknown): void {
  feel.softNo();
  toast({ text: problemText(createTranslator(useDevice.getState().locale), error), key: 'refused' });
}

type Money = Pick<SafetySettings, 'purchases' | 'monthlyCapCents'>;
/** One page: a book for everybody whose face was touched, and one purse for all of them, because money belongs to the family. */
interface Books {
  of: Map<string, RuleBook>;
  /** From the newest answer, whoever it was about. Otherwise the next face would show for a moment what was valid before. */
  money: StoreApi<Money | null>;
}

const bookOf = (id: string, money: Books['money']): RuleBook => {
  const heard = (answer: SafetySettings): SafetySettings => {
    money.setState({ purchases: answer.purchases, monthlyCapCents: answer.monthlyCapCents }, true);
    return answer;
  };
  return createRuleBook({
    lane,
    load: async () => heard(await services.net.call('GET /v1/family/players/:id/safety', { params: { id } })),
    async send(patch) {
      const answer = await services.net.call('PUT /v1/family/players/:id/safety', { params: { id }, body: patch });
      const { playerId, refresh } = useSession.getState();
      // only there stands which limit counts from tomorrow
      if (patch.purchases !== undefined || patch.monthlyCapCents !== undefined) await refresh().catch(() => undefined);
      // the own globe gets larger or smaller at once
      if (id === playerId)
        void useGame
          .getState()
          .syncNow()
          .catch(() => undefined);
      return heard(answer);
    },
    refused,
  });
};

export interface Rules {
  /** null as long as nobody knows them. */
  rules: SafetySettings | null;
  state: 'loading' | 'ready' | 'problem';
  error: unknown;
  /** Something is on its way to the server. */
  saving: boolean;
  /** The limit of the month that somebody has just asked for, in cents. */
  askedCap: number | null;
  /** Shows the new value at once. Refused: a note says why, and the old one is back. */
  change(patch: Patch): void;
  /** Another age of this child. The rules of that age come back with the answer. */
  changeAge(ageBand: KidBand): Promise<void>;
  again(): void;
}

/**
 * The rules of one player. A guest has them on the phone, everybody else asks the server. Nothing about another player is ever stored:
 * the books are gone together with the page.
 */
export function useRules(playerId: string | null): Rules {
  const guest = useSession((s) => s.status === 'guest');
  const own = useSession((s) => s.playerId === playerId);
  const role = useSession((s) => s.role);
  const mine = useGame((g) => g.player.safety);
  const [books] = useState<Books>(() => ({ of: new Map(), money: createStore<Money | null>(() => null) }));
  const id = playerId ?? '';
  let book = books.of.get(id);
  if (!book) {
    book = bookOf(id, books.money);
    books.of.set(id, book);
  }
  const { source, wishes, change } = book;
  const { value, state, error, again } = useLoaded(source, 'safety');
  const waiting = useStore(wishes);
  const money = useStore(books.money);

  if (guest)
    return {
      rules: mine,
      state: 'ready',
      error: null,
      saving: false,
      askedCap: null,
      change(patch) {
        const answer = useGame.getState().run({ type: 'safety.update', patch }, { parent: true });
        if (!answer.ok) refused(answer);
      },
      async changeAge(ageBand) {
        const answer = useGame.getState().run({ type: 'profile.update', patch: { ageBand } }, { parent: true });
        if (!answer.ok) refused(answer);
      },
      again,
    };
  // the phone of a child knows its own rules, with a connection or without
  if (role === 'kid' && own)
    return {
      rules: value ?? mine,
      state: 'ready',
      error: null,
      saving: false,
      askedCap: null,
      change() {},
      changeAge: async () => {},
      again,
    };
  // deleted on another phone a moment ago
  const gone = state === 'ready' && value === null;
  return {
    rules: value && withWishes({ ...value, ...money }, waiting),
    state: gone ? 'problem' : state,
    error: gone ? new NetError('notFound', 'Nobody knows this player any more', 404) : error,
    saving: waiting.length > 0,
    askedCap: wishedCap(waiting),
    change: (patch) => void change(patch),
    async changeAge(ageBand) {
      try {
        // behind the changes that are on their way: the rules of the new age count on top of them
        await lane(() => services.net.call('PATCH /v1/family/players/:id', { params: { id }, body: { ageBand } }));
      } catch (error) {
        return refused(error);
      }
      again();
      await useSession
        .getState()
        .refresh()
        .catch(() => undefined);
    },
    again,
  };
}
