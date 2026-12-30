import type { MemberInfo } from '@game/core';
import { minuteOfDay } from '@game/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { playFx } from '../../fx/index.ts';
import { inviteLink, nav, useAwake, useInFront, useUndisturbed } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { isNews } from '../../state/loaded.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  feel,
  glide,
  helpsToTryAgain,
  Icon,
  KeeperMedallion,
  Loading,
  problemText,
  QrCode,
  ROUND,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Arrival } from './arrival.ts';
import { watchFor } from './arrival.ts';
import { Password } from './Password.tsx';
import type { Guest } from './pairing.ts';
import { Leaf, Letters, Note, useRoomFor, useTile, wayToPhones } from './parts.tsx';

/** Without the live line somebody is noticed this late at most. */
const LOOK_MS = 5_000;

type Now =
  | { at: 'password' }
  | { at: 'making' }
  | { at: 'code'; code: string; expiresAt: number }
  | { at: 'over' }
  | { at: 'here'; who: MemberInfo }
  | { at: 'problem'; error: unknown };

export interface CodePageProps {
  guest: Guest;
  /** To the list. null = this page is all that somebody came for. */
  back: (() => void) | null;
}
/** Both phones lie side by side: this one shows a code, and it says so when the other one has come in. */
export function CodePage({ guest, back }: CodePageProps) {
  const t = useText();
  const { now, make, again } = useCode(guest);
  const { high } = useRoomFor();
  const name = guest === 'grownUp' ? null : t.nickname(guest.nickname);
  const failed = now.at === 'problem';
  useAwake(now.at === 'code');
  // the code works for longer than the rooms of the grown-ups stay open. And nobody asks right in the middle of the good news
  useUndisturbed(now.at === 'code' || now.at === 'here');

  if (now.at === 'here') return <Here who={now.who} back={back} />;
  if (now.at === 'password') return <Password back={back} onTyped={make} />;
  return (
    <Leaf
      title={t('pairing.title')}
      back={back}
      icon={failed ? 'postman' : undefined}
      top={!failed && !high}
      heading={name ? t('pairing.code.child', { name }) : t('pairing.code.grownUp')}
      // the picture arrives by itself, and with it comes nothing that a finger could touch
      state={now.at === 'making' ? 'code' : now.at}
      testID="pairing-code"
    >
      {failed ? (
        <>
          <Note icon="sign-info" text={problemText(t, now.error)} important />
          {helpsToTryAgain(now.error) ? (
            <Button label={t('common.button.tryAgain')} icon="sign-again" onPress={again} testID="pairing-again" />
          ) : null}
        </>
      ) : now.at === 'over' ? (
        <Asleep text={name ? t('pairing.code.overText') : t('pairing.password.again')} onAgain={again} />
      ) : (
        <Shown {...(now.at === 'code' ? now : {})} />
      )}
      {failed ? null : <OnTheOtherPhone />}
    </Leaf>
  );
}

/** Makes one code, and looks who comes in with it. A page that has slept goes on with the code that it has. */
function useCode(guest: Guest): { now: Now; make(password: string): Promise<void>; again(): void } {
  const inFront = useInFront();
  const first = guest === 'grownUp' ? 'password' : 'making';
  const [now, setNow] = useState<Now>({ at: first });
  const [arrival] = useState<Arrival>(() =>
    watchFor(guest, {
      phones: () => services.net.call('GET /v1/sessions'),
      refresh: () => useSession.getState().refresh(),
      family: () => useSession.getState().family,
    }),
  );
  const welcome = useCallback((who: MemberInfo): void => {
    feel.success();
    setNow({ at: 'here', who });
  }, []);
  /** Only a code for a grown-up needs the password. */
  const make = useCallback(
    async (password = ''): Promise<void> => {
      const came = await arrival.remember();
      if (came) return welcome(came);
      const { code, expiresAt } =
        guest === 'grownUp'
          ? await services.net.call('POST /v1/family/invite', { body: { password } })
          : await services.net.call('POST /v1/family/players/:id/pair-code', { params: { id: guest.playerId } });
      // somebody may have come in with the code from before while this one was on its way: that is the better news
      setNow((before) => (before.at === 'here' ? before : { at: 'code', code, expiresAt }));
    },
    [arrival, guest, welcome],
  );
  const making = useRef(false);
  const empty = now.at === 'making';
  useEffect(() => {
    if (!empty || making.current) return;
    making.current = true;
    make()
      .catch((error: unknown) => setNow({ at: 'problem', error }))
      .finally(() => {
        making.current = false;
      });
  }, [empty, make]);

  // somebody may still come in with the code from before while this phone asks for the password
  const waits = now.at === 'password' || now.at === 'code' || now.at === 'over';
  const until = now.at === 'code' ? now.expiresAt : null;
  useEffect(() => {
    if (!waits || !inFront) return;
    let away = false;
    let looking = false;
    const look = async (): Promise<void> => {
      if (looking) return;
      looking = true;
      // no network for a moment: the next look is in five seconds
      const who = await arrival.look().catch(() => null);
      looking = false;
      if (away) return;
      if (who) welcome(who);
      else if (until !== null && services.clock.now() >= until) setNow({ at: 'over' });
    };
    // the clock of the server decides: somebody may still get in when this phone thinks that it is too late
    const stop = services.realtime.listen((message) => {
      if (isNews(message, 'family')) void look();
    });
    const timer = until === null ? undefined : setInterval(() => void look(), LOOK_MS);
    return () => {
      away = true;
      stop();
      clearInterval(timer);
    };
  }, [waits, until, inFront, arrival, welcome]);

  return { now, make, again: () => setNow({ at: first }) };
}

/** The patch around the picture: air, and a sewn edge. */
const AROUND = 2 * (SPACE.medium + 2.5);
/** The picture is as large as it can be without pushing the letters off the screen. */
function usePictureSize(): number {
  const { width, height, high } = useRoomFor();
  return Math.floor(Math.min(high ? 340 : 240, width - AROUND, height * 0.36));
}

/** Without a code: the place where it will be, so that nothing jumps when it comes. */
function Shown({ code, expiresAt }: { code?: string; expiresAt?: number }) {
  const t = useText();
  const size = usePictureSize();
  const tile = useTile();
  if (!code || expiresAt === undefined)
    return (
      <View style={[styles.place, { height: size + AROUND + tile.height + LINE + 2 * SPACE.medium }]}>
        <Loading />
      </View>
    );
  return (
    <View style={styles.shown}>
      <QrCode value={inviteLink(code)} size={size} label={t('pairing.code.picture')} />
      <Letters code={code} />
      <Words kind="strong" color="soft" align="center" testID="pairing-until">
        {t('pairing.code.until', { time: t.time(minuteOfDay({ now: expiresAt, tz: services.clock.tz() })) })}
      </Words>
    </View>
  );
}
/** The time below the letters. */
const LINE = 24;

/** Nobody was too slow. The picture has gone to sleep, and one touch wakes up another one. */
function Asleep({ text, onAgain }: { text: string; onAgain(): void }) {
  const t = useText();
  const size = usePictureSize();
  return (
    <View style={styles.shown}>
      <View style={[styles.asleep, { width: size + AROUND, minHeight: size + AROUND }]} testID="pairing-over">
        <Icon name="lantern-asleep" size={Math.round(size * 0.4)} />
        <Words kind="heading" align="center" accessibilityLiveRegion="polite">
          {t('pairing.code.over')}
        </Words>
        <Words align="center" color="soft">
          {text}
        </Words>
      </View>
      <Button
        label={t('pairing.code.again')}
        icon="sign-again"
        size="big"
        wide
        onPress={onAgain}
        testID="pairing-new-code"
      />
    </View>
  );
}

/** Three things to do there, in this order. Whoever plays on it already takes another way to the same page. */
function OnTheOtherPhone() {
  const t = useText();
  const { high } = useRoomFor();
  const steps: ReadonlyArray<{ icon: IconName; text: string }> = [
    { icon: 'lantern', text: t('pairing.code.open') },
    { icon: 'tab-family', text: t('pairing.code.already', { button: t('onboarding.who.already') }) },
    { icon: 'camera', text: t('pairing.code.hold') },
  ];
  return (
    <Card style={styles.other}>
      <Words kind="heading">{t('pairing.code.other')}</Words>
      {steps.map(({ icon, text }, i) => (
        <View key={icon} style={styles.step} accessible accessibilityLabel={`${i + 1}. ${text}`}>
          <Icon name={icon} size={high ? 52 : 40} />
          <Words style={styles.grow}>{text}</Words>
        </View>
      ))}
      <Words kind={high ? 'strong' : 'label'} color="soft">
        {t('pairing.code.inside', { ...wayToPhones(t), join: t('parents.door.join.title') })}
      </Words>
    </Card>
  );
}

/** Somebody has sat down. */
function Here({ who, back }: { who: MemberInfo; back: (() => void) | null }) {
  const t = useText();
  const { calm } = useTheme();
  const { low, high } = useRoomFor();
  const name = t.nickname(who.nickname);
  const place = useRef<React.ComponentRef<typeof View>>(null);
  const size = useSharedValue(calm ? 1 : 0.4);
  useEffect(() => {
    size.value = glide(1, calm, 'pop');
    const timer = setTimeout(
      () =>
        place.current?.measureInWindow((x, y, w, h) =>
          playFx('confetti', { at: { x: x + w / 2, y: y + h / 2 }, tints: [who.avatar.color, colours.honey] }),
        ),
      JUMPS_MS,
    );
    return () => clearTimeout(timer);
  }, [calm, size, who]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return (
    <Leaf
      title={t('pairing.title')}
      back={back}
      picture={
        <View ref={place} collapsable={false} style={styles.who}>
          <Animated.View style={jump}>
            <KeeperMedallion avatar={who.avatar} size={low ? 132 : high ? 220 : 168} label="" />
          </Animated.View>
        </View>
      }
      heading={t('pairing.code.here', { name })}
      text={t('pairing.code.hereText')}
      footer={
        <Button
          label={t('common.button.done')}
          icon="sign-check"
          size="big"
          wide
          onPress={back ?? nav.back}
          testID="done"
        />
      }
      testID="pairing-here"
    />
  );
}
const JUMPS_MS = 260;

const styles = StyleSheet.create({
  shown: { alignItems: 'stretch', gap: SPACE.medium },
  place: { alignItems: 'center', justifyContent: 'center' },
  asleep: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    padding: SPACE.normal,
    borderRadius: ROUND.large,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperDeep,
  },
  other: { gap: SPACE.medium },
  step: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  grow: { flex: 1, minWidth: 0 },
  who: { alignSelf: 'center' },
});
