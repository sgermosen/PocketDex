import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW } from '../theme/tokens.ts';
import type { FlightTarget, Place } from './flights.ts';
import { registerTarget } from './flights.ts';

export const TABS = ['garden', 'album', 'globe', 'saga', 'family'] as const;
export type TabId = (typeof TABS)[number];
/** Height above the safe edge. */
export const TAB_BAR_HEIGHT = 78;

const PICTURES: Record<TabId, IconName> = {
  garden: 'tab-garden',
  album: 'tab-album',
  globe: 'tab-globe',
  saga: 'tab-saga',
  family: 'tab-family',
};
const LANDING: Partial<Record<TabId, FlightTarget>> = { garden: 'garden', album: 'album' };

export interface TabBarProps {
  current: TabId;
  onSelect: (tab: TabId) => void;
  /** Tabs with something new: a quiet honey-coloured dot. */
  news?: Partial<Record<TabId, boolean>>;
}

/** Growth rings of the board, two of them around a knot. */
const GRAIN = [
  'M0 21C70 17 120 27 200 21S330 16 400 22',
  'M0 33C60 30 120 36 200 33S290 28 318 28S350 36 400 34',
  'M0 45C40 42 70 43 92 43S130 52 200 46S330 42 400 47',
  'M0 57C40 56 70 57 92 57S140 60 210 57S330 54 400 59',
  'M0 69C80 66 140 72 220 68S340 66 400 70',
];

/** Five toys on a wooden shelf. The globe stands in the middle and is the biggest. */
export function TabBar({ current, onSelect, news }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  return (
    <View
      style={[styles.shelf, { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}
      accessibilityRole="tablist"
      testID="tab-bar"
    >
      <View style={styles.lit} />
      <View style={styles.shadow} />
      <Svg
        style={styles.grain}
        width="100%"
        height={TAB_BAR_HEIGHT}
        viewBox="0 0 400 78"
        preserveAspectRatio="none"
        pointerEvents="none"
      >
        {GRAIN.map((d) => (
          <Path
            key={d}
            d={d}
            fill="none"
            stroke="#5f3213"
            strokeOpacity={0.42}
            strokeWidth={1.6}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <Ellipse cx={92} cy={50} rx={7} ry={3} fill="#5f3213" fillOpacity={0.4} />
        <Ellipse cx={318} cy={33} rx={6} ry={2.6} fill="#5f3213" fillOpacity={0.4} />
      </Svg>
      <View style={styles.row}>
        {TABS.map((tab) => (
          <TabToy
            key={tab}
            tab={tab}
            current={tab === current}
            news={news?.[tab] ?? false}
            onSelect={onSelect}
            compact={compact}
          />
        ))}
      </View>
    </View>
  );
}

function TabToy({
  tab,
  current,
  news,
  onSelect,
  compact,
}: {
  tab: TabId;
  current: boolean;
  news: boolean;
  onSelect: (tab: TabId) => void;
  compact: boolean;
}) {
  const { calm, accent } = useTheme();
  const t = useText();
  const main = tab === 'globe';
  const size = main ? (compact ? 66 : 74) : compact ? 44 : 50;
  const up = useSharedValue(current ? 1 : 0);
  const down = useSharedValue(0);
  useEffect(() => {
    up.value =
      current && !calm
        ? withSequence(withTiming(1.7, { duration: 110 }), glide(1, calm, 'pop'))
        : glide(current ? 1 : 0, calm, 'pop');
  }, [current, calm, up]);
  const toy = useAnimatedStyle(() => ({
    transform: [{ translateY: -up.value * 6 + down.value * 3 }, { scale: 1 + up.value * 0.07 - down.value * 0.08 }],
  }));
  const shade = useAnimatedStyle(() => ({
    opacity: 0.32 - up.value * 0.12,
    transform: [{ scaleX: 1 - up.value * 0.14 }],
  }));
  const landing = LANDING[tab];
  const place = useCallback(
    (view: Place | null) => {
      if (landing) registerTarget(landing, view);
    },
    [landing],
  );
  const label = t(`shell.tabs.${tab}`);
  return (
    <Pressable
      testID={`tab-${tab}`}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={current}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tab();
        onSelect(tab);
      }}
      style={[styles.tab, main && styles.main]}
    >
      <Animated.View style={[styles.shade, { width: size * 0.7 }, shade]} />
      <Animated.View ref={place} collapsable={false} style={[{ marginTop: main ? -28 : 0 }, toy]}>
        <Icon name={PICTURES[tab]} size={size} />
        {news && !current ? <View style={styles.news} /> : null}
      </Animated.View>
      <View
        style={[
          styles.plate,
          compact && styles.narrow,
          // the light edge says it without colours: a red label on brown wood is brown for some
          current && { backgroundColor: accent.face, borderColor: colours.paperLight },
        ]}
      >
        <Words kind="label" lines={1} align="center" color={current ? accent.on : colours.cream} style={styles.label}>
          {label}
        </Words>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shelf: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#8f5730',
    borderTopWidth: 3,
    borderColor: '#6d3d1c',
    boxShadow: SHADOW.high,
  },
  lit: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, backgroundColor: '#c98a52' },
  grain: { position: 'absolute', left: 0, top: 0 },
  shadow: {
    ...StyleSheet.absoluteFill,
    top: 9,
    backgroundImage: 'linear-gradient(180deg, rgba(43,20,6,0.34), rgba(43,20,6,0) 45%)',
  },
  row: { flex: 1, flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 560, paddingHorizontal: 4 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 5 },
  main: { flex: 1.25 },
  shade: { position: 'absolute', bottom: 27, height: 9, borderRadius: 6, backgroundColor: '#2c1405' },
  plate: {
    marginTop: -1,
    maxWidth: '100%',
    paddingHorizontal: 7,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  narrow: { paddingHorizontal: 3 },
  label: { fontSize: 15, lineHeight: 19 },
  news: {
    position: 'absolute',
    top: 0,
    right: -3,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colours.honey,
    borderWidth: 2.5,
    borderColor: colours.paperLight,
  },
});
