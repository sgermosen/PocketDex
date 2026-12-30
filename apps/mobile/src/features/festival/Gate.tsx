import type { SpeciesId } from '@game/core';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { Drawing } from '../../ui/icons/draw.ts';
import { DRAWINGS } from '../../ui/icons/names.ts';
import { DURATION, feel, Heard, iconOr, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { Figure } from './Figure.tsx';
import { Inked } from './Inked.tsx';
import type { Poster } from './poster.ts';
import { whereIsLegend } from './poster.ts';
import { DOORWAY, GATE, gateOf, HINGES, WAY } from './prints/gate.ts';
import type { Inks } from './prints/print.ts';
import { Trail } from './Trail.tsx';

const VIEW = [0, 0, GATE.width, GATE.height] as const;

export interface GateProps {
  poster: Poster;
  legend: SpeciesId;
  /** Stays closed for a moment longer, whatever the rules say: until everybody looks at it. */
  closed?: boolean;
  width: number;
  inks: Inks;
  accent: string;
  /** Of the evening behind the gate. */
  sky: string;
}

/** The end of the path: somebody waits there. The gate opens when the last present of the path was collected. */
export function Gate({ poster, legend, closed = false, width, inks, accent, sky }: GateProps) {
  const t = useText();
  const content = useGame((g) => g.content);
  const met = useGame((g) => !!g.player.album[legend]?.purified);
  const personal = useGame((g) => g.player.personal);
  const species = content.speciesById.get(legend);
  const where = closed ? 'path' : whereIsLegend(poster, { personal });
  const open = where !== 'path';
  const sign = DRAWINGS[iconOr(poster.event.theme.icon, 'sun')];
  const print = useMemo(() => gateOf({ inks, accent, sky, sign, open }), [inks, accent, sky, sign, open]);
  const waits = useWaiting(where === 'waiting');
  const swing = useSwing(open);
  if (!species) return null;

  const { name } = species;
  const words = open
    ? t(`festival.gate.${where}`, { name })
    : met
      ? t('festival.gate.path', { name })
      : t('festival.gate.somebody');
  const scale = width / GATE.width;
  const box = { width, height: GATE.height * scale };
  const size = DOORWAY.size * scale;
  const sheet = (drawing: Drawing) => (
    <View style={styles.sheet}>
      <Inked drawing={drawing} view={VIEW} {...box} />
    </View>
  );
  const gate = (
    <>
      <View style={box} aria-hidden>
        {sheet(print.ground)}
        <View style={styles.sheet}>
          <Trail line={WAY} {...box} scale={scale} inks={inks} accent={accent} />
        </View>
        {sheet(print.arch)}
        <Animated.View
          style={[styles.sheet, { left: DOORWAY.x * scale - size / 2, top: DOORWAY.y * scale - size / 2 }, waits]}
        >
          <Figure species={species} size={size} met={met} ink={inks.key} />
        </Animated.View>
        {print.doors.map((door, i) => (
          <Door key={HINGES[i]} hinge={HINGES[i]! * scale} swing={swing}>
            <Inked drawing={door} view={VIEW} {...box} />
          </Door>
        ))}
        {sheet(print.step)}
      </View>
      <Words kind="heading" align="center" color={inks.key} accessibilityRole="text">
        {words}
      </Words>
    </>
  );
  return met ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words}
      onPress={() => {
        feel.open();
        nav.push('species', { id: legend });
      }}
      style={styles.whole}
      testID="gate"
    >
      {gate}
    </Pressable>
  ) : (
    <Heard text={words}>
      <View style={styles.whole} testID="gate">
        {gate}
      </View>
    </Heard>
  );
}

/** Whoever waits is not a picture: it moves from one foot to the other, and hops when it may come out. */
function useWaiting(free: boolean) {
  const { calm } = useTheme();
  const time = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    time.value = withRepeat(withTiming(1, { duration: 4_400, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(time);
      time.value = 0;
    };
  }, [calm, time]);
  return useAnimatedStyle(() => {
    const turn = Math.sin(time.value * Math.PI * 4);
    // two small hops, then a while of standing and looking
    const hop = free && time.value < 0.3 ? Math.abs(Math.sin((time.value / 0.3) * Math.PI * 2)) : 0;
    return { transform: [{ translateY: -9 * hop }, { rotate: `${turn * 1.8}deg` }] };
  });
}

function useSwing(open: boolean) {
  const { calm } = useTheme();
  const swing = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    // the eye needs a moment to get there
    swing.value = withTiming(open ? 1 : 0, {
      duration: calm ? 0 : DURATION.scene * 2,
      easing: Easing.bezier(0.5, 0, 0.3, 1.2),
    });
  }, [open, calm, swing]);
  return swing;
}

/** Seen from the front, a door that opens gets narrower. */
const EDGE_ON = 0.24;
function Door({ hinge, swing, children }: { hinge: number; swing: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - swing.value * (1 - EDGE_ON) }, { scaleY: 1 + swing.value * 0.05 }],
  }));
  return (
    <Animated.View style={[styles.sheet, { transformOrigin: [hinge, '92%', 0] }, style]}>{children}</Animated.View>
  );
}

const styles = StyleSheet.create({
  whole: { alignItems: 'center', gap: SPACE.small },
  sheet: { position: 'absolute', left: 0, top: 0 },
});
