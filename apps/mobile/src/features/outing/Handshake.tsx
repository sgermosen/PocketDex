import type { GameErrorCode } from '@game/core';
import { BALANCE, DAY } from '@game/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sparkles } from '../../fx/index.ts';
import { nav, useAwake, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useStage, useStageMissing } from '../../stage/index.ts';
import { useSleepyBattery } from '../../state/battery.ts';
import { useDusk } from '../../state/dusk.ts';
import { useGame } from '../../state/index.ts';
import { wayOf } from '../../state/way.ts';
import {
  Button,
  ECLIPSE_SIGN,
  FirstMoments,
  GrownUpLine,
  Icon,
  IconButton,
  Live,
  READING_WIDTH,
  ReadOn,
  SPACE,
  Speaker,
  SpokenTitle,
  ThumbPad,
  useBigScreen,
  useCrowded,
  useSize,
  useText,
  useTheme,
} from '../../ui/index.ts';
import type { Spot } from './LightRun.tsx';
import { LightRun } from './LightRun.tsx';
import { useMost } from './use-most.ts';

/** The lantern wakes up after three heartbeats of two people. */
const BEATS = 3;
/** Time to see the flame wake up before the door opens. */
const AWAKE_MS = 2_100;
const WEEK = 7 * DAY;
const WEATHER = 'tip:weather';
/** The week in which the evening or the battery had to be said instead. Only on this phone. */
const WEATHER_LATER = 'outing.weather';
/** The light of one thumb waits here for the other one. */
const HALF_WAY = 0.42;

type Thumb = 'big' | 'small';

/** The beginning of every walk: a grown-up and a child each hold one place, and together they wake the lantern. */
export function HandshakeScreen() {
  const t = useText();
  const { leftHanded, bigButtons, calm } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const mustBeTwo = useGame((g) => g.player.safety.requireHandshake);
  const week = weekOf(services.clock.now());
  const [askLater, setAskLater] = useState(false);
  useEffect(() => {
    void services.local.get<number>(WEATHER_LATER).then((later) => setAskLater(later === week));
  }, [week]);
  const askWeather = useGame((g) => g.player.flags[WEATHER] !== week) || askLater;
  // the walk itself and the way home; whoever walks from the sofa sits in the light
  const sun = useDusk(useGame((g) => g.player.safety.outingMinutes) + BALANCE.limits.wayHomeMinutes);
  const evening = useGame((g) => wayOf(g.player)) === 'stroll' ? 'light' : sun;

  const sleepyBattery = useSleepyBattery();

  const [held, setHeld] = useState<Record<Thumb, boolean>>({ big: false, small: false });
  const [places, setPlaces] = useState<Partial<Record<Thumb, Spot>>>({});
  const [beats, setBeats] = useState(0);
  /** Both have been there before, but let go too early. */
  const [again, setAgain] = useState(false);
  const [awake, setAwake] = useState<'together' | 'alone' | null>(null);
  // nobody shall hold two thumbs for three heartbeats and then hear that the globe is asleep. Asked all the time: it may strike eight, or the
  // moon may reach the sun, while they look for the second thumb, and in the morning the door opens for whoever was too early
  const refused = useGame(({ wouldRefuse }): GameErrorCode | null => {
    const no = wouldRefuse({ type: 'outing.start', together: true });
    return no === 'busy' ? null : no;
  });
  const [, lookAgain] = useState(0);
  const [{ height: said }, talk] = useSize();
  // Wick says long and short sentences, and the lantern stands still: the longest one so far has made room for all of them
  const above = useMost(said, `${width} ${height} ${fontScale}`);
  const [{ height: below }, thumbs] = useSize();
  const [bottom, setBottom] = useState(0);
  // the camera stands still while the flame wakes up, although the thumbs are gone
  useLayoutEffect(() => {
    if (!awake) setBottom(below);
  }, [awake, below]);
  const covers = { top: above, bottom };
  const noPicture = useStageMissing();

  useStage({ kind: 'title', lit: awake !== null }, { covers });
  useMusic(null);
  useAwake();

  // not a dependency of the heartbeats: they must not begin again because a minute has passed
  const unasked = useRef(false);
  unasked.current = askWeather && (evening !== 'light' || sleepyBattery);
  const setOut = useCallback((together: boolean): void => {
    const { run, player } = useGame.getState();
    const start = run({ type: 'outing.start', together });
    if (!start.ok) {
      // somebody has already opened the door, for example on the way back from another screen
      if (start.error === 'busy') return nav.reset('globe');
      // the clock has moved on since the rules were asked last
      return lookAgain((times) => times + 1);
    }
    const thisWeek = weekOf(services.clock.now());
    // also when something else had to be said instead: a missing flag would tell the server when the sun goes down here
    if (player.flags[WEATHER] !== thisWeek) run({ type: 'flag', key: WEATHER, value: thisWeek });
    void (unasked.current ? services.local.set(WEATHER_LATER, thisWeek) : services.local.remove(WEATHER_LATER));
    services.audio.play('wick-wakes');
    setAwake(together ? 'together' : 'alone');
  }, []);

  const both = held.big && held.small && awake === null && refused === null;
  useEffect(() => {
    if (!both) return;
    let count = 0;
    const stop = services.haptics.heartbeat(() => {
      count++;
      setBeats(count);
      if (count === BEATS) setOut(true);
    });
    return () => {
      stop();
      setBeats(0);
      if (count < BEATS) setAgain(true);
    };
  }, [both, setOut]);
  useEffect(() => {
    if (!awake) return;
    const timer = setTimeout(() => nav.reset('globe'), AWAKE_MS);
    return () => clearTimeout(timer);
  }, [awake]);

  // the places are gone, and a thumb that was on one of them cannot say any more that it was lifted
  useEffect(() => {
    if (!refused) return;
    setHeld({ big: false, small: false });
    setAgain(false);
  }, [refused]);

  const hold = (thumb: Thumb) => (on: boolean) => {
    if (on) {
      services.audio.unlock();
      services.haptics.play('soft');
      services.audio.play('rub-warm', { volume: 0.5 });
    }
    setHeld((now) => (now[thumb] === on ? now : { ...now, [thumb]: on }));
  };
  const put = (thumb: Thumb) => (at: Spot) => setPlaces((now) => ({ ...now, [thumb]: at }));

  const line = refused
    ? // the day was full before this walk began: "time for the campfire" would be wrong here
      t(refused === 'sleepy' ? 'home.asleep.fullDay' : `common.error.${refused}`)
    : awake
      ? t(awake === 'together' ? 'outing.handshake.awake' : 'outing.handshake.awakeAlone')
      : both
        ? t('outing.handshake.warm')
        : held.big || held.small
          ? t('outing.handshake.one')
          : t(again ? 'outing.handshake.again' : 'outing.handshake.both');

  // the camera puts the lantern into the middle of what is left between the bubble and the thumbs
  const lantern: Spot = { x: width / 2, y: (covers.top + height - covers.bottom) / 2 };
  const free = height - covers.top - covers.bottom - SPACE.normal;
  const large = useBigScreen();
  const glass = Math.min(large ? 260 : 168, Math.max(72, free));
  // beside the portrait and the cross one word stands below the other: there the bubble gets a row of its own
  const narrow = width < 360 || fontScale > 1.2;
  const crowded = useCrowded();
  const forGrownUp =
    evening !== 'light'
      ? t(`outing.handshake.evening.${evening}`)
      : sleepyBattery
        ? // a hint and no ban: short walks are fine
          t('home.trouble.battery')
        : askWeather
          ? t('outing.handshake.weather')
          : null;
  // large letters on a low screen: the places are still larger than any button, and Wick's first line stays above the hearts
  const roomy =
    crowded && height < 620 ? 0.62 : Math.min(large ? 1.3 : 1, Math.max(0.78, Math.min(width / 390, height / 760)));
  const reach = (thumb: Thumb): number =>
    awake === 'together' ? 1 : !held[thumb] ? 0 : both ? HALF_WAY + ((1 - HALF_WAY) * beats) / BEATS : HALF_WAY;
  const pads: Thumb[] = leftHanded ? ['small', 'big'] : ['big', 'small'];

  return (
    <View style={styles.screen}>
      <SpokenTitle>{t('home.asleep.go')}</SpokenTitle>
      {(['big', 'small'] as const).map((thumb) =>
        places[thumb] ? (
          <LightRun
            key={thumb}
            from={places[thumb]}
            to={lantern}
            reach={reach(thumb)}
            bend={(places[thumb].x < lantern.x ? -1 : 1) * 34}
          />
        ) : null,
      )}
      {noPicture && free >= 48 ? (
        <View
          style={[styles.lantern, { left: lantern.x - glass / 2, top: lantern.y - glass / 2 }]}
          pointerEvents="none"
        >
          <Icon name={awake ? 'light' : 'lantern-asleep'} size={glass} />
        </View>
      ) : null}
      {awake ? <Sparkles at={lantern} /> : null}

      <View
        {...talk}
        // large letters on a small phone: the bubble ends where the thumbs begin, and its words can be pulled
        style={[styles.top, { paddingTop: insets.top + SPACE.small, maxHeight: height - covers.bottom }]}
        pointerEvents="box-none"
      >
        <View style={[styles.talk, narrow && styles.talkWide]}>
          <Speaker
            who="wick"
            face={awake ? 'laughing' : refused ? 'calm' : both ? 'happy' : 'calm'}
            text={line}
            {...(refused === 'eclipse' ? { title: ECLIPSE_SIGN } : narrow ? { title: <View />, size: 60 } : {})}
          />
        </View>
      </View>

      <View
        {...thumbs}
        style={[styles.bottom, { paddingBottom: insets.bottom + SPACE.normal }]}
        pointerEvents="box-none"
      >
        {refused ? (
          <OneTouch>
            <Button
              label={t(nav.has('garden') ? 'shell.tabs.garden' : 'common.button.back')}
              icon={nav.has('garden') ? 'tab-garden' : 'moon'}
              size="big"
              onPress={() => (nav.has('garden') ? nav.reset('garden') : nav.back())}
              testID="handshake-leave"
            />
          </OneTouch>
        ) : awake ? null : (
          <Animated.View exiting={FadeOut.duration(260)} style={styles.play}>
            {/* large letters on a low screen: Wick's first sentence needs the room, and hearts fill up only while somebody holds */}
            {roomy < 0.7 && !held.big && !held.small ? null : (
              <Live
                style={styles.beats}
                accessible
                accessibilityLabel={t('outing.handshake.beats', { have: beats, need: BEATS })}
                says={t('outing.handshake.beats', { have: beats, need: BEATS })}
              >
                {Array.from({ length: BEATS }, (_, i) => (
                  <View key={i} style={styles.beat}>
                    <Icon name="sign-heart-empty" size={34} color="rgba(255,250,240,0.75)" />
                    {i < beats ? (
                      <Animated.View
                        style={styles.full}
                        entering={calm ? FadeIn.duration(160) : ZoomIn.springify().damping(11).stiffness(320)}
                      >
                        <Icon name="heart" size={38} />
                      </Animated.View>
                    ) : null}
                  </View>
                ))}
              </Live>
            )}
            <View style={styles.pads}>
              {pads.map((thumb, i) => (
                <ThumbPad
                  key={thumb}
                  label={t(`outing.handshake.${thumb}`)}
                  size={Math.round((thumb === 'big' ? 150 : 116) * roomy)}
                  held={held[thumb]}
                  onHold={hold(thumb)}
                  onPlace={put(thumb)}
                  toggles={bigButtons}
                  turn={i}
                  testID={`thumb-${thumb}`}
                />
              ))}
              {bigButtons ? <FirstMoments /> : null}
            </View>
            {!forGrownUp ? null : crowded ? (
              // Wick's words and the thumbs come first. This one can be pulled
              <View style={styles.low}>
                <ReadOn>
                  <GrownUpLine text={forGrownUp} />
                </ReadOn>
              </View>
            ) : (
              <GrownUpLine text={forGrownUp} />
            )}
            {mustBeTwo ? null : (
              <OneTouch>
                <Button
                  label={t('outing.handshake.alone')}
                  icon="walk"
                  kind="secondary"
                  onPress={() => setOut(false)}
                  testID="handshake-alone"
                />
              </OneTouch>
            )}
          </Animated.View>
        )}
      </View>
      {awake ? null : (
        <IconButton
          icon="sign-close"
          label={t('common.button.notNow')}
          feeling="back"
          onPress={nav.back}
          style={[styles.close, { top: insets.top + SPACE.small }]}
          testID="handshake-close"
        />
      )}
    </View>
  );
}

/** A thumb counts from the first moment on (`holds` in index.ts). What one short touch sets off waits until everybody can have seen it. */
function OneTouch({ children }: { children: React.ReactNode }) {
  return (
    <View>
      {children}
      <FirstMoments />
    </View>
  );
}

const weekOf = (now: number): number => Math.floor(now / WEEK);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  lantern: { position: 'absolute' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  talk: { width: '100%', flexShrink: 1, maxWidth: READING_WIDTH, paddingLeft: SPACE.normal, paddingRight: 84 },
  talkWide: { paddingRight: SPACE.normal },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  play: { width: '100%', alignItems: 'center', gap: SPACE.medium, paddingHorizontal: SPACE.normal },
  low: { alignSelf: 'stretch', maxHeight: 76 },
  beats: { flexDirection: 'row', gap: SPACE.medium },
  beat: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  full: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pads: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.huge },
  close: { position: 'absolute', right: SPACE.normal },
});
