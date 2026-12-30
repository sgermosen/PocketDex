import type { FriendInfo, MemberInfo } from '@game/core';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { askOnce, nav } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import { useFriends } from '../../state/people.ts';
import {
  Button,
  DURATION,
  FirstMoments,
  feel,
  glide,
  inSentences,
  KeeperMedallion,
  Loading,
  LongList,
  MarkedFace,
  Page,
  READING_WIDTH,
  Row,
  Rows,
  SPACE,
  Trouble,
  useFreeWindow,
  useSaid,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import { Asking } from './Asking.tsx';
import { ChildFriends } from './ChildFriends.tsx';
import { FindFriend } from './FindFriend.tsx';
import { FriendTray } from './FriendTray.tsx';
import { BETWEEN_SEATS, inRows, isLarge, seatsIn, sorted } from './friends.ts';
import { GuestLetter } from './GuestLetter.tsx';
import { LetterTray } from './LetterTray.tsx';
import { NobodyYet } from './NobodyYet.tsx';
import { OwnCard } from './OwnCard.tsx';

const GLIDE = LinearTransition.duration(DURATION.normal);
/** So high a window is at least, counted in the letters of its owner, when a question and the big button have room in it together. */
const ROOM_FOR_BOTH = 500;

/** Everybody from other families who sits at this player's table. There is no search and no list of strangers. */
export function FriendsScreen() {
  const t = useText();
  const signedIn = useSession((s) => s.status === 'signedIn');
  if (signedIn) return <Table />;
  return (
    <Page title={t('friends.title')} icon="friends" ground="paper" onBack={nav.back}>
      <GuestLetter />
    </Page>
  );
}

function Table() {
  const t = useText();
  const { width, height, fontScale } = useFreeWindow();
  const { friends, state, error, again } = useFriends();
  const code = useSession((s) => s.friendCode);
  const role = useSession((s) => s.role);
  const members = useSession((s) => s.family?.members);
  const { asking, waiting, asked, close } = useMemo(() => sorted(friends, t), [friends, t]);

  const column = Math.min(READING_WIDTH, width - 2 * SPACE.normal);
  const large = isLarge(width);
  const seats = seatsIn(column, Math.min(fontScale, TYPE.label.grow) * (large ? 1.4 : 1));
  const place = Math.floor((column - (seats - 1) * BETWEEN_SEATS) / seats);
  const rows = useMemo(() => inRows(close, seats), [close, seats]);
  const kids = role === 'adult' ? (members ?? []).filter((member) => member.role === 'kid') : [];
  const [first] = asking;
  useSaid(first ? inSentences([t.nickname(first.nickname), t('friends.asks.question')]) : null);

  const letters = [...waiting, ...asked];
  const somebody = asking.length + letters.length + close.length > 0;
  const find = (
    <Button
      label={t('friends.find.button')}
      icon="camera"
      size="big"
      // whoever asks comes first: a page has only one next step
      kind={first ? 'secondary' : 'primary'}
      wide
      onPress={() => nav.tray(FindFriend, undefined, { tall: true })}
      testID="find"
    />
  );
  /** Very large letters on a small phone: at the bottom it would lie over the two answers. */
  const findLast = first !== undefined && height / fontScale < ROOM_FOR_BOTH;
  return (
    <>
      <Page
        title={t('friends.title')}
        icon="friends"
        ground="paper"
        onBack={nav.back}
        scroll={false}
        footer={findLast ? null : find}
      >
        <LongList
          data={rows}
          keyExtractor={([one]) => one!.playerId}
          renderItem={({ item }) => (
            <View style={styles.row}>
              {item.map((friend) => (
                <Seat key={friend.playerId} friend={friend} width={place} face={large ? 120 : 96} />
              ))}
            </View>
          )}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.above}>
              {state === 'problem' ? <Trouble error={error} again={again} /> : null}
              {asking.map((friend) => (
                <Animated.View key={friend.playerId} entering={FadeIn.duration(DURATION.normal)} layout={GLIDE}>
                  <Asking friend={friend} again={again} />
                </Animated.View>
              ))}
              {code ? (
                <Animated.View layout={GLIDE}>
                  <OwnCard code={code} />
                </Animated.View>
              ) : null}
              {letters.length ? (
                <Animated.View layout={GLIDE}>
                  <Rows>
                    {letters.map((friend) => (
                      <Letter key={friend.playerId} friend={friend} />
                    ))}
                  </Rows>
                </Animated.View>
              ) : null}
              {somebody || state === 'problem' ? null : state === 'loading' ? <Loading size={56} /> : <NobodyYet />}
            </View>
          }
          {...(kids.length || findLast
            ? {
                ListFooterComponent: (
                  <View style={styles.below}>
                    {kids.length ? <Children kids={kids} /> : null}
                    {findLast ? find : null}
                  </View>
                ),
              }
            : {})}
        />
      </Page>
      {/* an answered question makes room for another one, above it or below, and a yes belongs to one person only */}
      <FirstMoments key={asking.map(({ playerId }) => playerId).join()} />
    </>
  );
}

/** A letter that is still somewhere: at the own grown-up, or on its way. */
function Letter({ friend }: { friend: FriendInfo }) {
  const t = useText();
  const here = friend.status === 'waitingParent';
  return (
    <Row
      picture={<MarkedFace avatar={friend.avatar} size={64} sign={here ? 'parents' : 'envelope'} />}
      title={t.nickname(friend.nickname)}
      text={here ? t('friends.waiting') : t('friends.asked')}
      onPress={() => nav.tray(LetterTray, { friend })}
      testID={`letter-${friend.playerId}`}
    />
  );
}

/** One place at the table. All are the same size, in the order of their names. */
function Seat({ friend, width, face }: { friend: FriendInfo; width: number; face: number }) {
  const t = useText();
  const { calm } = useTheme();
  const name = t.nickname(friend.nickname);
  const down = useSharedValue(0);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.06 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        nav.tray(FriendTray, { friend });
      }}
      style={[styles.seat, { width }]}
      testID={`friend-${friend.playerId}`}
    >
      <Animated.View style={pressed} aria-hidden>
        <KeeperMedallion avatar={friend.avatar} size={Math.min(face, width)} label={name} />
      </Animated.View>
      <Words kind="label" align="center" lines={2}>
        {name}
      </Words>
    </Pressable>
  );
}

/** A grown-up can look after the friends of each child at any time. */
function Children({ kids }: { kids: MemberInfo[] }) {
  const t = useText();
  return (
    <Rows>
      {kids.map(({ playerId, nickname, avatar }) => (
        <Row
          key={playerId}
          picture={<MarkedFace avatar={avatar} size={52} sign="parents" />}
          title={t('friends.child.title', { name: t.nickname(nickname) })}
          onPress={() => {
            void askOnce().then((yes) => {
              if (yes) nav.tray(ChildFriends, { playerId, nickname }, { tall: true });
            });
          }}
          testID={`child-${playerId}`}
        />
      ))}
    </Rows>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE.medium },
  above: { gap: SPACE.normal, paddingBottom: SPACE.tiny },
  row: { flexDirection: 'row', justifyContent: 'center', gap: BETWEEN_SEATS },
  seat: { alignItems: 'center', gap: SPACE.small, paddingVertical: SPACE.tiny },
  below: { gap: SPACE.normal, paddingTop: SPACE.medium },
});
