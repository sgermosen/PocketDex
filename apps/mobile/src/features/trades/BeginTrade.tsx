import type { AvatarLook, TradeInfo } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { Person } from '../../state/people.ts';
import { peopleOf, useFriends } from '../../state/people.ts';
import { Button, EmptyState, Loading, Page, PeoplePicker, Trouble, useSaid, useText } from '../../ui/index.ts';
import { ChooseFriend } from './ChooseFriend.tsx';
import { refusal } from './refusal.ts';
import { TwoHands } from './TwoHands.tsx';
import { LOWEST } from './table.ts';
import { partners } from './trades.ts';
import { trading } from './use-trades.ts';

export interface BeginTradeProps {
  me: string;
  away: ReadonlySet<string>;
  onBack(): void;
  onBegun(trade: TradeInfo): void;
}

/** With whom, and who may move: two little pages, and somebody lies on a new table. */
export function BeginTrade(props: BeginTradeProps) {
  const t = useText();
  const family = useSession((s) => s.family);
  const safety = useGame((g) => g.player.safety);
  const { friends, state, error, again } = useFriends();
  const everybody = useMemo(() => peopleOf(family, props.me, friends), [family, props.me, friends]);
  const people = useMemo(() => partners(safety, everybody), [safety, everybody]);
  if (people.length) return <Pages {...props} people={people} />;

  const { trading: rule } = safety;
  return (
    <Page title={t('trade.title')} icon="trade" ground="paper" onBack={props.onBack} testID={`trading-${rule}`}>
      {rule === 'off' ? (
        <EmptyState large icon="trade" title={t('trade.off')} text={t('trade.offText')} />
      ) : rule === 'family' ? (
        <EmptyState large icon="trade" title={t('trade.onlyFamily')} text={t('trade.onlyFamilyText')} />
      ) : state === 'loading' ? (
        <Loading />
      ) : state === 'problem' ? (
        <Trouble error={error} again={again} />
      ) : (
        <EmptyState
          large
          icon="friends"
          title={t('trade.nobody')}
          {...(nav.has('friends')
            ? {
                action: {
                  label: t('gifts.toFriends'),
                  icon: 'friends' as const,
                  onPress: () => nav.push('friends'),
                  testID: 'to-friends',
                },
              }
            : {})}
        />
      )}
    </Page>
  );
}

function Pages({ people, away, onBack, onBegun }: BeginTradeProps & { people: Person[] }) {
  const t = useText();
  /** With one person at the table there is nothing to choose. */
  const only = people.length === 1 ? people[0]!.playerId : null;
  const [who, setWho] = useState<string | null>(only);
  const [choosing, setChoosing] = useState(only !== null);
  const person = people.find(({ playerId }) => playerId === who);
  useSaid(choosing ? null : t('trade.whom'));

  async function show(uid: string): Promise<string | null> {
    if (!person) return null;
    try {
      onBegun(await trading.begin(person.playerId, uid));
      return null;
    } catch (error) {
      return refusal(t, error, t.nickname(person.nickname));
    }
  }
  if (choosing && person)
    return (
      <ChooseFriend
        name={t.nickname(person.nickname)}
        face={person.avatar}
        away={away}
        onShow={show}
        onBack={() => (only ? onBack() : setChoosing(false))}
      />
    );
  return (
    <Page
      title={t('trade.whom')}
      icon="trade"
      ground="paper"
      onBack={onBack}
      testID="trade-whom"
      footer={
        <Button
          label={t('common.button.next')}
          icon="sign-next"
          size="big"
          wide
          disabled={!person}
          onPress={() => setChoosing(true)}
          testID="next"
        />
      }
    >
      <PeoplePicker people={people} value={who} onChange={setWho} label={t('trade.whom')} testID="whom" />
      <EmptyTable other={person ?? null} />
    </Page>
  );
}

/** The table before anybody lies on it: the own hand is there already, and whoever is chosen holds out a hand, too. It only takes the room that is left. */
function EmptyTable({ other }: { other: Person | null }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const [room, setRoom] = useState(0);
  const seat = (name: string, avatar: AvatarLook) => ({ name, avatar, offer: null, nodded: false });
  return (
    <View style={styles.room} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)} aria-hidden>
      {room >= LOWEST ? (
        <View style={StyleSheet.absoluteFill}>
          <TwoHands mine={seat(t('family.you'), own)} other={other && seat(t.nickname(other.nickname), other.avatar)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ room: { flexGrow: 1 } });
