import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../feel.ts';
import { Portrait } from '../game/Portrait.tsx';
import { Icon } from '../icons/Icon.tsx';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE, seam } from '../theme/tokens.ts';
import type { WaitingToast } from './toasts.ts';
import { dropToast, noteLine, stayFor, useNoteLines, useToasts } from './toasts.ts';

interface ToastsProps {
  /** Space that the HUD needs, for screens that do not say where their own top ends. */
  top?: number;
  /** A sheet lies in front: it begins further down, and there it has its title and its way back. */
  sheet?: boolean;
}

/** Mounted once by App.tsx. */
export function Toasts({ top = 0, sheet = false }: ToastsProps) {
  const insets = useSafeAreaInsets();
  const waiting = useToasts((state) => state.waiting);
  const line = useNoteLines((lines) => (sheet ? 0 : noteLine(lines, top)));
  const [now] = waiting;
  return (
    <View style={[styles.place, { top: insets.top + line + SPACE.small }]} pointerEvents="box-none">
      {now ? <Note key={now.id} note={now} others={waiting.length} /> : null}
    </View>
  );
}

function Note({ note, others }: { note: WaitingToast; others: number }) {
  const { calm, realm } = useTheme();
  const tint = note.colour ?? realm.accent;
  const here = useSharedValue(0);
  const pulled = useSharedValue(0);
  const leaving = useRef(false);

  const leave = (): void => {
    if (leaving.current) return;
    leaving.current = true;
    const gone = (): void => dropToast(note.id);
    here.value = withTiming(0, { duration: 190 }, () => {
      'worklet';
      scheduleOnRN(gone);
    });
  };
  const away = useRef(leave);
  away.current = leave;

  useEffect(() => {
    here.value = glide(1, calm, 'pop');
    AccessibilityInfo.announceForAccessibility(note.text);
  }, [calm, here, note.text]);
  useEffect(() => {
    const timer = setTimeout(() => away.current(), stayFor(note.text, others));
    return () => clearTimeout(timer);
  }, [note.text, others]);

  const swipe = usePanGesture({
    activeOffsetY: [-6, 6],
    runOnJS: false,
    onUpdate: (event) => {
      'worklet';
      pulled.value = event.translationY < 0 ? event.translationY : event.translationY * 0.15;
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationY < -18 || event.velocityY < -400) scheduleOnRN(leave);
      else pulled.value = glide(0, calm, 'pop');
    },
  });
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(here.value, [0, 0.4], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - here.value) * -90 + pulled.value }, { rotate: `${(1 - here.value) * -3}deg` }],
  }));

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View style={[styles.note, { borderColor: mix(tint, colours.paper, 0.35) }, style]}>
        <View style={seam(mix(tint, colours.paper, 0.5), 5, 24)} />
        <Pressable
          style={styles.press}
          accessibilityRole="button"
          accessibilityLabel={note.text}
          testID="toast"
          onPress={() => {
            feel.tap();
            leave();
            note.onPress?.();
          }}
        >
          <View style={[styles.patch, { backgroundColor: mix(tint, colours.paperLight, 0.7) }]}>
            {note.species ? (
              <Portrait species={note.species} size={44} bare />
            ) : (
              <Icon name={note.icon ?? 'spark'} size={36} />
            )}
          </View>
          <Ink value={colours.ink}>
            <Words kind="strong" lines={4} style={styles.text}>
              {note.text}
            </Words>
          </Ink>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: SPACE.medium, right: SPACE.medium, alignItems: 'center' },
  note: {
    maxWidth: 440,
    borderRadius: 24,
    borderWidth: 2.5,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  press: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    minHeight: 60,
    paddingVertical: 8,
    paddingLeft: 9,
    paddingRight: SPACE.large,
  },
  patch: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  text: { flexShrink: 1 },
});
