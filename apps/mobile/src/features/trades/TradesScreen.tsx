import { DEFAULT_AVATAR } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import { peopleOf, useFriends } from '../../state/people.ts';
import { EmptyState, FirstMoments, Loading, Page, Trouble, useText } from '../../ui/index.ts';
import { BeginTrade } from './BeginTrade.tsx';
import { ChooseFriend } from './ChooseFriend.tsx';
import { refusal } from './refusal.ts';
import { TradeList } from './TradeList.tsx';
import { TradeTable } from './TradeTable.tsx';
import { keepersOf, kidsOf, myTurn, onTables, sidesOf } from './trades.ts';
import { trading, useTrades } from './use-trades.ts';

/** Two people lay a Brumigo each on a table, look at each other and nod. Nobody can be hurried, and nobody loves the wrong one away. */
export function TradesScreen({ params }: { params: Screens['trades'] }) {
  const t = useText();
  const me = useSession((s) => s.playerId);
  if (me) return <Tables me={me} first={params?.id ?? null} />;
  return (
    <Page title={t('trade.title')} icon="trade" ground="paper" onBack={nav.back}>
      <EmptyState
        large
        icon="envelope"
        title={t('home.side.letter')}
        text={t('trade.guest')}
        {...(nav.has('account')
          ? {
              action: {
                label: t('common.button.askGrownUp'),
                icon: 'parents' as const,
                onPress: () => nav.push('account', { step: 'register' }),
                testID: 'guest-letter',
              },
            }
          : {})}
      />
    </Page>
  );
}

/** What this player looks at: all tables, a new one that begins, one of them, or the own friends to answer with. */
type Place = { at: 'list' } | { at: 'new' } | { at: 'table' | 'answer'; id: string };

function Tables({ me, first }: { me: string; first: string | null }) {
  const t = useText();
  const [place, setPlace] = useState<Place>(first ? { at: 'table', id: first } : { at: 'list' });
  const open = place.at === 'table' || place.at === 'answer' ? place.id : null;
  const { value, state, error, again } = useTrades(open !== null);
  const away = useMemo(() => onTables(value, me), [value, me]);
  const family = useSession((s) => s.family);
  const kids = useMemo(() => kidsOf(family?.members ?? [], me), [family, me]);
  const { friends } = useFriends();
  const faces = useMemo(
    () => new Map(peopleOf(family, me, friends).map(({ playerId, avatar }) => [playerId, avatar])),
    [family, me, friends],
  );
  const keepers = useMemo(() => keepersOf(friends, family?.members ?? []), [family, friends]);

  // the list may be from yesterday: only a new answer can say that a table has gone, or that there is none yet
  const old = useRef(value);
  useEffect(() => {
    if (value === old.current || state !== 'ready') return;
    setPlace((now) => {
      if (now.at === 'new') return now;
      if (now.at !== 'list' && value.some(({ id }) => id === now.id)) return now;
      return { at: value.length ? 'list' : 'new' };
    });
  }, [value, state]);

  const toList = (): void => setPlace({ at: 'list' });
  // the answer of the server may come when this player looks at something else already
  const close = (id: string): void => setPlace((now) => ('id' in now && now.id === id ? { at: 'list' } : now));
  const trade = value.find(({ id }) => id === open);
  const page = () => {
    if (trade && place.at === 'answer' && myTurn(trade, me) === 'answer') {
      const { playerId, nickname } = sidesOf(trade, me).other;
      const name = t.nickname(nickname);
      return (
        <ChooseFriend
          name={name}
          face={faces.get(playerId) ?? DEFAULT_AVATAR}
          away={away}
          onShow={(uid) =>
            trading.answer(trade.id, uid).then(
              () => null,
              (problem) => refusal(t, problem, name),
            )
          }
          onBack={() => setPlace({ at: 'table', id: trade.id })}
        />
      );
    }
    if (trade)
      return (
        <TradeTable
          key={trade.id}
          trade={trade}
          me={me}
          kids={kids}
          face={faces.get(sidesOf(trade, me).other.playerId) ?? null}
          keeper={keepers.get(sidesOf(trade, me).other.playerId)}
          onChoose={() => setPlace({ at: 'answer', id: trade.id })}
          onBack={() => close(trade.id)}
        />
      );
    if (place.at === 'new')
      return (
        <BeginTrade
          me={me}
          away={away}
          onBack={() => (value.length ? toList() : nav.back())}
          onBegun={({ id }) => setPlace((now) => (now.at === 'new' ? { at: 'table', id } : now))}
        />
      );
    if (value.length)
      return (
        <TradeList
          me={me}
          kids={kids}
          trades={value}
          faces={faces}
          state={state}
          error={error}
          again={again}
          onOpen={(id) => setPlace({ at: 'table', id })}
          onBegin={() => setPlace({ at: 'new' })}
        />
      );
    return (
      <Page title={t('trade.title')} icon="trade" ground="paper" onBack={nav.back}>
        {state === 'problem' ? <Trouble error={error} again={again} /> : <Loading />}
      </Page>
    );
  };
  return (
    <>
      {page()}
      {/* the pages of this screen take each other's place: "Not this time" lies where "Show it" was */}
      <FirstMoments key={`${place.at} ${open} ${trade && myTurn(trade, me, kids)}`} />
    </>
  );
}
