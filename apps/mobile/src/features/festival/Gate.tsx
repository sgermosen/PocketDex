import type { SpeciesId } from '@game/core';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { DRAWINGS } from '../../ui/icons/names.ts';
import { DURATION, feel, Heard, iconOr, Portrait, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { Inked } from './Inked.tsx';
import type { Poster } from './poster.ts';
import { whereIsLegend } from './poster.ts';
import { DOORWAY, GATE, gateOf, WAY } from './prints/gate.ts';
import type { Inks } from './prints/print.ts';
import { Trail } from './Trail.tsx';

const VIEW = [0, 0, GATE.width, GATE.height] as const;

export interface GateProps {
  poster: Poster;
  legend: SpeciesId;
  /** Stays closed for a moment longer, whatever the rules say. */
  closed?: boolean;
  width: number;
  inks: Inks;
  accent: string;
}

/** The end of the path: somebody waits there. The gate opens when all presents of the path were collected. */
export function Gate({ poster, legend, closed = false, width, inks, accent }: GateProps) {
  const t = useText();
  const { calm } = useTheme();
  const content = useGame((g) => g.content);
  const met = useGame((g) => !!g.player.album[legend]?.purified);
  const personal = useGame((g) => g.player.personal);
  const species = content.speciesById.get(legend);
  const where = closed ? 'path' : whereIsLegend(poster, { personal });
  const open = where !== 'path';
  const sign = DRAWINGS[iconOr(poster.event.theme.icon, 'sun')];
  const print = useMemo(() => gateOf({ inks, accent, sign, open }), [inks, accent, sign, open]);

  /** Whoever waits is not a picture: it moves a little from one foot to the other. */
  const breath = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    breath.value = withRepeat(withTiming(1, { duration: 1_900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => {
      cancelAnimation(breath);
      breath.value = 0;
    };
  }, [calm, breath]);
  const waits = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * breath.value }, { rotate: `${breath.value * 3 - 1.5}deg` }],
  }));

  if (!species) return null;
  const { name } = species;
  const words = open
    ? t(`festival.gate.${where}`, { name })
    : met
      ? t('festival.gate.path', { name })
      : t('festival.gate.somebody');
  const scale = width / GATE.width;
  const height = GATE.height * scale;
  const size = DOORWAY.size * scale;
  const picture = (
    <View style={{ width, height }}>
      <View style={styles.sheet}>
        <Inked drawing={print.ground} view={VIEW} width={width} height={height} />
      </View>
      <View style={styles.sheet}>
        <Trail line={WAY} width={width} height={height} scale={scale} inks={inks} accent={accent} />
      </View>
      <View style={styles.sheet}>
        <Inked drawing={print.arch} view={VIEW} width={width} height={height} />
      </View>
      <Animated.View
        style={[styles.sheet, { left: DOORWAY.x * scale - size / 2, top: DOORWAY.y * scale - size / 2 }, waits]}
      >
        <Portrait species={species} size={size} look={met ? 'friend' : 'shape'} bare />
      </Animated.View>
      <Animated.View key={where} entering={FadeIn.duration(DURATION.scene)} style={styles.sheet}>
        <Inked drawing={print.doors} view={VIEW} width={width} height={height} />
      </Animated.View>
    </View>
  );
  const caption = (
    <Words kind="heading" align="center" color={inks.key} accessibilityRole="text">
      {words}
    </Words>
  );
  if (!met)
    return (
      <Heard text={words}>
        <View style={styles.whole} testID="gate">
          <View aria-hidden>{picture}</View>
          {caption}
        </View>
      </Heard>
    );
  return (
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
      <View aria-hidden>{picture}</View>
      {caption}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  whole: { alignItems: 'center', gap: SPACE.small },
  sheet: { position: 'absolute', left: 0, top: 0 },
});
