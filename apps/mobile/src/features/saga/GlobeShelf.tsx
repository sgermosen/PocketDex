import type { RealmDef, RealmId } from '@game/core';
import { realmShare } from '@game/core';
import type { ComponentRef } from 'react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useGame } from '../../state/index.ts';
import { arc } from '../../ui/icons/draw.ts';
import { colours, Drawn, feel, glide, Scroller, SPACE, useText, useTheme } from '../../ui/index.ts';
import { Figure } from './Figure.tsx';
import { glassOf, globeAsleep, globeBehind } from './snow-globe.ts';

/** Height of the board on which the globes stand. */
const BOARD = 14;
/** Above the globes, so that the one that is looked at can come up. */
const AIR = 8;
export const shelfHeight = (globe: number): number => AIR + globe + BOARD;

export interface GlobeShelfProps {
  /** Width and height of a globe. */
  size: number;
  looked: RealmId;
  onLook: (realm: RealmDef) => void;
}

/** Eight snow globes on a wooden board. The one that is looked at stands in the middle, in the light. */
export function GlobeShelf({ size, looked, onLook }: GlobeShelfProps) {
  const t = useText();
  const { calm } = useTheme();
  const realms = useGame((g) => g.content.realms);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [room, setRoom] = useState(0);
  const step = size + SPACE.small;
  const length = realms.length * step - SPACE.small + 2 * SPACE.normal;
  const index = realms.findIndex(({ id }) => id === looked);
  const place = Math.min(Math.max(0, length - room), Math.max(0, SPACE.normal + index * step - (room - size) / 2));

  // the first time it simply lies there, later everybody sees it move
  const opened = useRef(false);
  useEffect(() => {
    if (room <= 0) return;
    list.current?.scrollTo({ x: place, animated: opened.current && !calm });
    opened.current = true;
  }, [place, room, calm]);

  return (
    <View accessibilityRole="tablist" accessibilityLabel={t('saga.shelf')} testID="globe-shelf">
      <Scroller
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        // a sleeping screen has no width, but its shelf stays where it was
        onLayout={({ nativeEvent }) => setRoom((old) => nativeEvent.layout.width || old)}
        contentContainerStyle={styles.row}
      >
        {realms.map((realm) => (
          <SnowGlobe
            key={realm.id}
            realm={realm}
            size={size}
            looked={realm.id === looked}
            onPress={() => onLook(realm)}
          />
        ))}
      </Scroller>
      <View style={styles.board} pointerEvents="none">
        <View style={styles.edge} />
      </View>
    </View>
  );
}

/** The guardian behind the glass, as a share of the globe. */
const INSIDE = 0.56;

const SnowGlobe = memo(function SnowGlobe({
  realm,
  size,
  looked,
  onPress,
}: {
  realm: RealmDef;
  size: number;
  looked: boolean;
  onPress: () => void;
}) {
  const t = useText();
  const { calm } = useTheme();
  const awake = useGame((g) => g.player.realms[realm.id]?.unlocked ?? false);
  const share = useGame((g) => realmShare(g.player, realm));
  const met = useGame((g) => !!g.player.album[realm.guardian]?.purified);
  const guardian = useGame((g) => g.content.speciesById.get(realm.guardian));
  const drawings = useMemo(
    () =>
      awake ? { behind: globeBehind(realm.theme), glass: glassOf(realm.theme) } : { behind: globeAsleep(realm.theme) },
    [awake, realm.theme],
  );

  const up = useSharedValue(looked ? 1 : 0);
  const turn = useSharedValue(0);
  useEffect(() => {
    up.value = glide(looked ? 1 : 0, calm, 'pop');
  }, [looked, calm, up]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * up.value }, { rotate: `${turn.value}deg` }, { scale: 1 + 0.05 * up.value }],
  }));
  const light = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, up.value)) }));

  const label = !awake
    ? t('saga.asleep.label', { globe: realm.name })
    : share === 1
      ? t('saga.shines', { globe: realm.name })
      : realm.name;
  const inner = size * (awake ? 0.76 : 0.84);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={looked}
      onPress={() => {
        if (awake) feel.tab();
        // somebody turns over under the cloth
        else if (!calm)
          turn.value = withSequence(
            withTiming(-5, { duration: 90 }),
            withTiming(4, { duration: 150 }),
            withTiming(-2, { duration: 140 }),
            withTiming(0, { duration: 120 }),
          );
        onPress();
      }}
      style={{ width: size, height: size }}
      testID={`globe-${realm.id}`}
    >
      <Animated.View style={[styles.light, light]} />
      <Animated.View style={[styles.globe, style]}>
        {awake ? <Stitches share={share} size={size} /> : null}
        <View style={{ width: inner, height: inner }}>
          <Drawn drawing={drawings.behind} size={inner} />
          {drawings.glass ? (
            <>
              {guardian ? (
                <View style={[styles.guardian, { top: inner * 0.14 }]}>
                  <Figure species={guardian} size={inner * INSIDE} look={met ? 'friend' : 'shape'} />
                </View>
              ) : null}
              <View style={styles.glass}>
                <Drawn drawing={drawings.glass} size={inner} />
              </View>
            </>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
});

/** One stitch for each stage, around the glass and open where the foot stands. */
const STITCHES = 12;
const OPEN = { from: 128, to: 412 } as const;

function Stitches({ share, size }: { share: number; size: number }) {
  const done = Math.round(share * STITCHES);
  const step = (OPEN.to - OPEN.from) / STITCHES;
  const thread = (from: number, to: number): string =>
    Array.from({ length: to - from }, (_, i) => {
      const start = OPEN.from + (from + i) * step;
      return arc(42, 40, 37.4, start + 4.6, start + step - 4.6);
    }).join('');
  return (
    <Svg width={size} height={size} viewBox="0 0 84 84" style={StyleSheet.absoluteFill} aria-hidden>
      <Path
        d={thread(done, STITCHES)}
        stroke="#8c532a"
        strokeOpacity={0.55}
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
      <Path d={thread(0, done)} stroke="#7c430f" strokeWidth={7.4} strokeLinecap="round" fill="none" />
      <Path d={thread(0, done)} stroke="#ffd15c" strokeWidth={4.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: SPACE.small,
    paddingHorizontal: SPACE.normal,
    paddingTop: AIR,
    paddingBottom: BOARD - 6,
  },
  globe: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  guardian: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  glass: { position: 'absolute', left: 0, top: 0 },
  light: {
    position: 'absolute',
    top: -8,
    left: -10,
    right: -10,
    bottom: -6,
    backgroundImage:
      'radial-gradient(circle, rgba(255,246,214,0.95) 0%, rgba(255,236,176,0.55) 52%, rgba(255,236,176,0) 70%)',
  },
  // the globes stand on it, a little in front of its back edge
  board: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BOARD,
    zIndex: -1,
    backgroundColor: '#b87641',
    borderTopWidth: 2,
    borderColor: colours.woodDeep,
  },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: '#8f5730' },
});
