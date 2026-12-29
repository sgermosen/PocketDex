import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useStage, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { Icon, IconButton, SPACE, StoryPlayer, useText, useTheme } from '../../ui/index.ts';
import { ShelfGlobe } from './ShelfGlobe.tsx';

/** Until the bubble was measured: speaker and three lines. */
const FIRST_GUESS = 340;
const FALL_MS = 520;
/** Points of the watch, beside a globe that has room for it. */
const WATCH = 76;

/** Beat 4. Nana shows the first globe, and somebody who has no time runs through it. */
export function ShelfStory({ onDone }: { onDone(): void }) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const content = useGame((g) => g.content);
  const realm = useGame((g) => g.player.realm);
  const heard = useGame((g) => g.player.realms[g.player.realm]?.introSeen === true);
  const beats = content.realmById.get(realm)?.intro ?? [];
  const { avatar } = useGame((g) => g.player.profile);
  const missing = useStageMissing();
  const [talk, setTalk] = useState(FIRST_GUESS);
  const [lost, setLost] = useState(false);
  const top = insets.top + SPACE.small;
  useStage({ kind: 'globe', view: 'overview' }, { covers: { top, bottom: insets.bottom + talk } });

  const done = (): void => {
    // the journey offers the stories that nobody has heard yet
    if (!heard) useGame.getState().run({ type: 'realm.introSeen', realm });
    onDone();
  };
  const ground = height - insets.bottom - talk;
  const globe = Math.round(Math.min(480, width * 0.86, (ground - top) * 0.94));
  return (
    <View style={[styles.screen, { paddingTop: top, paddingBottom: insets.bottom }]}>
      {missing ? (
        <View style={[styles.shelf, { top, height: ground - top }]} pointerEvents="none" aria-hidden>
          <ShelfGlobe size={globe} look={avatar} />
        </View>
      ) : null}
      {lost ? <LostWatch from={top} to={ground} size={Math.min(WATCH, globe * 0.27)} beside={globe * 0.3} /> : null}
      <View style={styles.told}>
        <StoryPlayer
          beats={beats}
          speciesOf={(id) => content.speciesById.get(id)}
          onDone={done}
          {...(heard ? { onSkip: done } : {})}
          onBeat={(index) => {
            if (beats[index]?.speaker === 'hurry') setLost(true);
          }}
          onHeight={(points) => setTalk((most) => Math.max(most, points))}
        />
      </View>
      <IconButton
        icon="sign-back"
        label={t('common.button.back')}
        feeling="back"
        size={48}
        onPress={nav.back}
        style={[styles.back, { top }]}
        testID="welcome-back"
      />
    </View>
  );
}

/** Count Hurry has no time to pick it up. It stays where it falls, whatever is said afterwards. */
function LostWatch({ from, to, size, beside }: { from: number; to: number; size: number; beside: number }) {
  const { calm } = useTheme();
  const way = useSharedValue(calm ? 1 : 0);
  const hop = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    way.value = withTiming(1, { duration: FALL_MS, easing: Easing.in(Easing.quad) });
    const timer = setTimeout(() => {
      services.audio.play('tap-soft');
      services.haptics.play('soft');
      hop.value = withSequence(
        withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) }),
        withTiming(0.3, { duration: 100, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 100, easing: Easing.in(Easing.quad) }),
      );
    }, FALL_MS);
    return () => clearTimeout(timer);
  }, [calm, way, hop]);
  const fall = useAnimatedStyle(() => ({
    transform: [
      { translateX: beside },
      { translateY: from - size + (to - from) * way.value - hop.value * 46 },
      { rotate: `${-150 + 168 * way.value - hop.value * 14}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.watch, fall]}
      {...(calm ? { entering: FadeIn } : {})}
      pointerEvents="none"
      aria-hidden
    >
      <Icon name="watch" size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  told: { flex: 1 },
  back: { position: 'absolute', left: SPACE.normal },
  shelf: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  watch: { position: 'absolute', top: 0, alignSelf: 'center' },
});
