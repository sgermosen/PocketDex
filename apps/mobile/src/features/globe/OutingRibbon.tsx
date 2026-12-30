import type { Outing } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { colours, glide, Icon, IconButton, ROUND, SHADOW, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { daylightOf, sunOf } from './now.ts';

export interface OutingRibbonProps {
  outing: Outing;
  /** The position of the phone is being used: whoever holds it has to know that. */
  live: boolean;
  /** A small picture beside the metres. No number, and never red: nobody has done anything wrong. */
  sleepyBattery: boolean;
  onHome: () => void;
}

const SUN = 34;

/** The walk of today: a sun on its way to the campfire, and the metres so far. No minutes, no numbers for time. */
export function OutingRibbon({ outing, live, sleepyBattery, onHome }: OutingRibbonProps) {
  const t = useText();
  const { calm } = useTheme();
  const sun = useSharedValue(sunOf(outing));
  const at = sunOf(outing);
  useEffect(() => {
    sun.value = glide(at, calm, 'settle');
  }, [at, calm, sun]);
  const way = useAnimatedStyle(() => ({ left: `${Math.min(1, Math.max(0, sun.value)) * 100}%` }));
  return (
    <View style={styles.ribbon}>
      <View
        style={styles.walk}
        accessible
        accessibilityRole="text"
        accessibilityLabel={[
          t.distance(outing.meters),
          t(`home.walk.daylight.${daylightOf(outing)}`),
          ...(live ? [t('home.walk.live')] : []),
          ...(sleepyBattery ? [t('home.trouble.battery')] : []),
        ].join('. ')}
      >
        <View style={styles.metres}>
          <Icon name={live ? 'live-map' : 'steps'} size={26} />
          <Words kind="number" lines={1} testID="metres">
            {t.distance(outing.meters)}
          </Words>
          {live ? (
            <Words kind="label" lines={1} color="soft" style={styles.live}>
              {t('common.walkMode.gps')}
            </Words>
          ) : null}
          {sleepyBattery ? (
            <View style={styles.battery} testID="sleepy-battery">
              <Icon name="sign-battery" size={24} color={colours.inkSoft} />
            </View>
          ) : null}
        </View>
        <View style={styles.sky}>
          <View style={styles.path}>
            <Animated.View style={[styles.sun, way]}>
              <Icon name="sun" size={SUN} />
            </Animated.View>
          </View>
        </View>
      </View>
      <IconButton
        icon="campfire"
        label={t('home.walk.campfire')}
        kind="quiet"
        size={56}
        onPress={onHome}
        testID="to-campfire"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingLeft: SPACE.normal,
    paddingRight: 4,
    paddingVertical: 3,
    borderRadius: ROUND.large,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paper,
    boxShadow: SHADOW.float,
  },
  walk: { flex: 1, gap: 2 },
  metres: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  live: { flexShrink: 1 },
  battery: { marginLeft: 'auto', marginRight: SPACE.tiny },
  sky: {
    height: 14,
    borderRadius: 7,
    paddingHorizontal: SUN / 2,
    backgroundImage: 'linear-gradient(90deg, #9fd8f7 0%, #ffe08a 52%, #ff9f5e 80%, #7b6cc0 100%)',
    borderWidth: 1.5,
    borderColor: 'rgba(43,37,64,0.18)',
  },
  path: { flex: 1 },
  sun: { position: 'absolute', top: -(SUN - 11) / 2, marginLeft: -SUN / 2 },
});
