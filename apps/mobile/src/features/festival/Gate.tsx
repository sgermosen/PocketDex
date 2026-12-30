import type { SpeciesId } from '@game/core';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { Drawing } from '../../ui/icons/draw.ts';
import { DRAWINGS } from '../../ui/icons/names.ts';
import { DURATION, feel, Heard, iconOr, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { EVEN } from './even.ts';
import { Figure } from './Figure.tsx';
import { Inked } from './Inked.tsx';
import type { Poster } from './poster.ts';
import { whereIsLegend } from './poster.ts';
import { DOORWAY, GATE, gateOf, HINGES, WAY } from './prints/gate.ts';
import type { Inks } from './prints/print.ts';
import { Trail } from './Trail.tsx';
import { useStanding } from './use-standing.ts';

const VIEW = [0, GATE.top, GATE.width, GATE.height] as const;
/** Larger than this it would be higher than the window that shows it. */
const WIDEST = 480;

export interface GateProps {
  poster: Poster;
  legend: SpeciesId;
  /** Stays closed for a moment longer, whatever the rules say: until everybody looks at it. */
  closed?: boolean;
  width: number;
  inks: Inks;
  /** Of the stones. */
  accent: string;
  /** Of the path. */
  colour: string;
  /** Of the evening behind the gate. */
  sky: string;
}

/** The end of the path: somebody waits there. The gate opens when the last present of the path was collected. */
export function Gate({ poster, legend, closed = false, width, inks, accent, colour, sky }: GateProps) {
  const t = useText();
  const content = useGame((g) => g.content);
  const met = useGame((g) => !!g.player.album[legend]?.purified);
  const personal = useGame((g) => g.player.personal);
  const species = content.speciesById.get(legend);
  const where = closed ? 'path' : whereIsLegend(poster, { personal });
  const open = where !== 'path';
  const sign = DRAWINGS[iconOr(poster.event.theme.icon, 'sun')];
  const print = useMemo(() => gateOf({ inks, accent, sky, sign, open }), [inks, accent, sky, sign, open]);
  const waits = useStanding({ glad: where === 'waiting' });
  const swing = useSwing(open);
  const comes = useAnimatedStyle(() => ({ transform: [{ scale: INSIDE + swing.value * (1 - INSIDE) }] }));
  if (!species) return null;

  const { name } = species;
  const words = open
    ? t(`festival.gate.${where}`, { name })
    : met
      ? t('festival.gate.path', { name })
      : t('festival.gate.somebody');
  const scale = Math.min(width, WIDEST) / GATE.width;
  const box = { width: GATE.width * scale, height: GATE.height * scale };
  const size = DOORWAY.outside * scale;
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
          <Trail line={WAY} {...box} top={GATE.top} scale={scale} inks={inks} accent={colour} />
        </View>
        {sheet(print.arch)}
        <Animated.View
          style={[
            styles.sheet,
            styles.somebody,
            { left: DOORWAY.x * scale - size / 2, top: (DOORWAY.ground - GATE.top) * scale - size },
            comes,
          ]}
        >
          <Animated.View style={waits}>
            <Figure species={species} size={size} met={met} ink={inks.key} />
          </Animated.View>
        </Animated.View>
        {print.doors.map((door, i) => (
          <Door key={HINGES[i]} hinge={HINGES[i]! * scale} swing={swing}>
            <Inked drawing={door} view={VIEW} {...box} />
          </Door>
        ))}
        {sheet(print.step)}
      </View>
      <Words {...EVEN} kind="heading" align="center" color={inks.key} accessibilityRole="text">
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

const INSIDE = DOORWAY.size / DOORWAY.outside;
/** Seen from the front, a door that opens gets narrower. */
const EDGE_ON = 0.24;
function Door({ hinge, swing, children }: { hinge: number; swing: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - swing.value * (1 - EDGE_ON) }, { scaleY: 1 + swing.value * 0.05 }],
  }));
  return (
    <Animated.View style={[styles.sheet, { transformOrigin: [hinge, '90%', 0] }, style]}>{children}</Animated.View>
  );
}

const styles = StyleSheet.create({
  whole: { alignItems: 'center', gap: SPACE.small },
  sheet: { position: 'absolute', left: 0, top: 0 },
  somebody: { transformOrigin: 'bottom' },
});
