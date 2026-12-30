import type { FriendInfo, MemberInfo } from '@game/core';
import type { ComponentRef } from 'react';
import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { NetError } from '../../contracts/services.ts';
import { playFx } from '../../fx/index.ts';
import { askOnce, nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { useFriends } from '../../state/people.ts';
import type { IconName } from '../../ui/index.ts';
import {
  ask,
  Button,
  Card,
  colours,
  DURATION,
  feel,
  glide,
  inSentences,
  KeeperMedallion,
  Loading,
  LongList,
  Page,
  QrCode,
  READING_WIDTH,
  Row,
  Rows,
  SPACE,
  toast,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import { ChildFriends } from './ChildFriends.tsx';
import { FindFriend } from './FindFriend.tsx';
import { FriendTray } from './FriendTray.tsx';
import { BETWEEN_SEATS, inHalves, inRows, seatsIn, sorted, whyNot } from './friends.ts';
import { GuestLetter, Marked, Trouble, useSaid } from './parts.tsx';

const GLIDE = LinearTransition.duration(DURATION.normal);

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
  const { width, fontScale } = useWindowDimensions();
  const { friends, state, error, again } = useFriends();
  const code = useSession((s) => s.friendCode);
  const role = useSession((s) => s.role);
  const members = useSession((s) => s.family?.members);
  const { asking, waiting, asked, close } = useMemo(() => sorted(friends, t), [friends, t]);

  const column = Math.min(READING_WIDTH, width - 2 * SPACE.normal);
  const seats = seatsIn(column, Math.min(fontScale, TYPE.label.grow));
  const place = Math.floor((column - (seats - 1) * BETWEEN_SEATS) / seats);
  const rows = useMemo(() => inRows(close, seats), [close, seats]);
  const kids = role === 'adult' ? (members ?? []).filter((member) => member.role === 'kid') : [];
  const [first] = asking;
  useSaid(first ? inSentences([t.nickname(first.nickname), t('friends.asks.question')]) : null);

  const letters = [
    ...waiting.map((friend) => ({ friend, sign: 'parents' as const, text: t('friends.waiting') })),
    ...asked.map((friend) => ({ friend, sign: 'envelope' as const, text: t('friends.asked') })),
  ];
  return (
    <Page
      title={t('friends.title')}
      icon="friends"
      ground="paper"
      onBack={nav.back}
      scroll={false}
      footer={
        <Button
          label={t('friends.find.button')}
          icon="camera"
          size="big"
          wide
          onPress={() => nav.tray(FindFriend, undefined, { tall: true })}
          testID="find"
        />
      }
    >
      <LongList
        data={rows}
        keyExtractor={([one]) => one!.playerId}
        renderItem={({ item }) => (
          <View style={styles.row}>
            {item.map((friend) => (
              <Seat key={friend.playerId} friend={friend} width={place} />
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
                  {letters.map((letter) => (
                    <Letter key={letter.friend.playerId} {...letter} again={again} />
                  ))}
                </Rows>
              </Animated.View>
            ) : null}
            {close.length ? (
              <Words kind="heading" align="center">
                {t('friends.yours')}
              </Words>
            ) : state === 'loading' ? (
              <Loading size={56} />
            ) : asking.length || letters.length || state === 'problem' ? null : (
              <Words align="center" color="soft">
                {t('friends.nobody')}
              </Words>
            )}
          </View>
        }
        {...(kids.length ? { ListFooterComponent: <Children kids={kids} /> } : {})}
      />
    </Page>
  );
}

/** Held out to somebody who stands beside you: face, picture and signs. The picture holds the eight signs and nothing else. */
function OwnCard({ code }: { code: string }) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const { nickname, avatar } = useGame((g) => g.player.profile);
  const name = t.nickname(nickname);
  const narrow = width < 360;
  const picture = narrow || height < 640 ? 148 : width > 600 ? 232 : 196;
  return (
    <Card style={[styles.own, narrow && styles.narrow]} testID="own-card">
      <Words kind="strong" align="center">
        {t('friends.card.show')}
      </Words>
      <View style={styles.beside}>
        <View style={styles.who}>
          <KeeperMedallion avatar={avatar} size={narrow ? 72 : width > 600 ? 132 : 88} label={name} />
          <Words kind="label" align="center" aria-hidden>
            {name}
          </Words>
        </View>
        <QrCode value={code} size={picture} label={t('friends.card.picture', { code: code.split('').join(' ') })} />
      </View>
      {/* whoever listens has heard them with the picture */}
      <Words kind="title" align="center" style={styles.signs} aria-hidden testID="own-code">
        {inHalves(code)}
      </Words>
    </Card>
  );
}

/** Both answers weigh the same: a no is as fine as a yes, and nobody over there hears about it. */
function Asking({ friend, again }: { friend: FriendInfo; again(): void }) {
  const t = useText();
  const { width } = useWindowDimensions();
  const [said, setSaid] = useState<'yes' | 'no' | null>(null);
  const place = useRef<ComponentRef<typeof View>>(null);
  const params = { id: friend.playerId };
  const name = t.nickname(friend.nickname);

  async function answer(yes: boolean): Promise<void> {
    setSaid(yes ? 'yes' : 'no');
    try {
      if (!yes) await services.net.call('DELETE /v1/friends/:id', { params });
      else {
        const { status } = await services.net.call('POST /v1/friends/:id/accept', { params });
        feel.success();
        const made = status === 'friend';
        const words = made ? t('friends.sent.made', { name }) : t('friends.waiting');
        if (made) {
          place.current?.measureInWindow((x, y, w, h) => playFx('hearts', { at: { x: x + w / 2, y: y + h / 2 } }));
          toast({ text: words, icon: 'friends', key: 'friends' });
        } else AccessibilityInfo.announceForAccessibility(words);
      }
      // the card goes with the next list: until then its buttons rest
      again();
    } catch (error) {
      setSaid(null);
      feel.softNo();
      await explain(error);
    }
  }
  async function explain(error: unknown): Promise<void> {
    const problem = error instanceof NetError ? error.code : '';
    if (problem === 'notFound') {
      again();
      return toast({ text: t('friends.asks.gone'), icon: 'envelope', key: 'friends' });
    }
    if (problem !== 'emailUnverified') return toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    // only grown-ups have an address
    const go = await ask({
      title: whyNot(t, error),
      icon: 'envelope',
      grownUp: true,
      yes: { label: t('friends.letter') },
      no: true,
    });
    if (go) nav.push('account', { step: 'manage' });
  }

  const under = width < 360;
  return (
    <View ref={place} collapsable={false}>
      <Card look="felt" colour={colours.honey} style={styles.asking} testID={`asks-${friend.playerId}`}>
        <KeeperMedallion avatar={friend.avatar} size={96} label={name} />
        <View style={styles.names}>
          <Words kind="heading" align="center">
            {name}
          </Words>
          <Words align="center">{t('friends.asks.question')}</Words>
        </View>
        <View style={[styles.answers, under && styles.under]}>
          {(['yes', 'no'] as const).map((which) => (
            <Button
              key={which}
              label={t(`friends.asks.${which}`)}
              hint={name}
              icon={which === 'yes' ? 'sign-check' : 'sign-close'}
              kind="secondary"
              busy={said === which}
              disabled={said !== null}
              onPress={() => void answer(which === 'yes')}
              style={under ? styles.whole : styles.half}
              testID={`${which}-${friend.playerId}`}
            />
          ))}
        </View>
      </Card>
    </View>
  );
}

/** A letter that is still somewhere: at the own grown-up, or on its way. It simply stays here, and can be taken back. */
function Letter({ friend, sign, text, again }: { friend: FriendInfo; sign: IconName; text: string; again(): void }) {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const name = t.nickname(friend.nickname);
  async function takeBack(): Promise<void> {
    setBusy(true);
    try {
      await services.net.call('DELETE /v1/friends/:id', { params: { id: friend.playerId } });
      again();
    } catch (error) {
      setBusy(false);
      feel.softNo();
      toast({ text: whyNot(t, error), icon: 'postman', key: 'friends' });
    }
  }
  return (
    <Row
      picture={<Marked avatar={friend.avatar} size={64} sign={sign} />}
      title={name}
      text={text}
      end={
        <Button
          label={t('friends.takeBack')}
          hint={name}
          icon="sign-back"
          kind="secondary"
          busy={busy}
          onPress={() => void takeBack()}
          testID={`take-back-${friend.playerId}`}
        />
      }
      testID={`letter-${friend.playerId}`}
    />
  );
}

/** One place at the table. All are the same size, in the order of their names. */
function Seat({ friend, width }: { friend: FriendInfo; width: number }) {
  const t = useText();
  const { calm } = useTheme();
  const name = t.nickname(friend.nickname);
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.06 }] }));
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
      <Animated.View style={face} aria-hidden>
        <KeeperMedallion avatar={friend.avatar} size={Math.min(96, width)} label={name} />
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
    <View style={styles.children}>
      <Rows>
        {kids.map(({ playerId, nickname, avatar }) => (
          <Row
            key={playerId}
            picture={<Marked avatar={avatar} size={52} sign="parents" />}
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
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE.medium },
  above: { gap: SPACE.normal, paddingBottom: SPACE.tiny },
  own: { gap: SPACE.small },
  narrow: { paddingHorizontal: SPACE.small, paddingVertical: SPACE.medium },
  beside: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  who: { flexGrow: 1, flexShrink: 1, flexBasis: 72, alignItems: 'center', gap: SPACE.small },
  signs: { letterSpacing: 3 },
  asking: { alignItems: 'center', gap: SPACE.medium },
  names: { alignSelf: 'stretch', gap: SPACE.hair },
  answers: { flexDirection: 'row', alignSelf: 'stretch', gap: SPACE.medium },
  under: { flexDirection: 'column', gap: SPACE.small },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  whole: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: BETWEEN_SEATS },
  seat: { alignItems: 'center', gap: SPACE.small, paddingVertical: SPACE.tiny },
  children: { paddingTop: SPACE.medium },
});
