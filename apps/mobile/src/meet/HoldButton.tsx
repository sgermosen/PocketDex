import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useInFront } from '../nav/index.ts';
import type { IconName } from '../ui/index.ts';
import { doubleTap, glide, Icon, SHADOW, SPACE, useCrowded, useTheme, vinyl, Words } from '../ui/index.ts';

export interface HoldButtonProps {
  label: string;
  icon: IconName;
  colour: string;
  /** true while a finger lies on it, false when it is lifted. */
  onHold(on: boolean): void;
  /** A screen reader cannot hold anything: its touch means "until it is done". */
  onActivate(): void;
  testID?: string;
}

const SIZE = 92;
const THICK = 8;

/**
 * A round toy that counts only the finger that lies on itself, so that two people can hold two of them at the same time.
 * RN's Pressable cannot do that: it knows one finger for the whole screen.
 */
export function HoldButton({ label, icon, colour, onHold, onActivate, testID }: HoldButtonProps) {
  const { calm } = useTheme();
  const crowded = useCrowded();
  const down = useSharedValue(0);
  const toy = vinyl(colour);
  const hold = (on: boolean): void => {
    down.value = glide(on ? 1 : 0, calm, on ? 'press' : 'pop');
    onHold(on);
  };
  // something lies over the button, for example because somebody walks on: the finger below it has let go
  const inFront = useInFront();
  const latest = useRef(hold);
  latest.current = hold;
  useEffect(() => {
    if (!inFront) latest.current(false);
  }, [inFront]);
  const finger = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onBegin: () => hold(true),
    onFinalize: () => hold(false),
  });
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * (THICK - 1) }] }));
  return (
    <View style={styles.column}>
      <GestureDetector gesture={finger}>
        <View
          collapsable={false}
          style={styles.touch}
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          {...doubleTap(onActivate)}
          testID={testID}
        >
          <View style={[styles.lip, { backgroundColor: toy.lip, borderColor: toy.rim }]} />
          <Animated.View
            style={[
              styles.face,
              face,
              {
                backgroundColor: toy.face,
                borderColor: toy.rim,
                boxShadow: `inset 0px 3px 0px ${toy.light}, inset 0px -4px 0px ${toy.shade}`,
              },
            ]}
          >
            <Icon name={icon} size={SIZE * 0.6} />
          </Animated.View>
        </View>
      </GestureDetector>
      {/* Wick says it already, and with large letters the ribbon needs that room */}
      {crowded ? null : (
        <View style={styles.word} aria-hidden>
          <Words kind="label" align="center">
            {label}
          </Words>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: SPACE.tiny },
  touch: { width: SIZE, height: SIZE + THICK },
  lip: {
    position: 'absolute',
    top: THICK,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    boxShadow: SHADOW.toy,
  },
  face: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: { paddingHorizontal: SPACE.small, borderRadius: 12, backgroundColor: 'rgba(255,253,246,0.9)' },
});
