import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { useGame } from '../../state/index.ts';
import { Icon, Portrait } from '../../ui/index.ts';
import { besideKeeper, SIZE } from './flat.ts';
import type { OnHop, Place } from './place.ts';
import { useHop } from './place.ts';
import type { Drawing, Standing } from './things.ts';

/** Somebody, a well, the lantern of home or the gate. It lies on the layer that moves, so by itself it only makes room for the keeper. */
export const Thing = memo(function Thing({
  thing: { key, drawing, pos, points, close, neighbour },
  place: { x, y, scale },
  keeper,
  buddy,
  night,
  onHop,
}: {
  thing: Standing;
  place: Place;
  /** Points across. */
  keeper: number;
  /** Somebody walks beside the keeper. */
  buddy: boolean;
  night: boolean;
  onHop: OnHop;
}) {
  const hop = useHop(key, onHop);
  // whoever is far away does not have to work anything out while the keeper walks
  const still = useSharedValue(0);
  const [keeperX, keeperY] = close ? [x, y] : [still, still];
  const least = close ? points + keeper / 2 - 4 : 0;
  const style = useAnimatedStyle(() => {
    const [kx, ky] = [keeperX.value * scale.value, -keeperY.value * scale.value];
    const at = besideKeeper(pos.x * scale.value - kx, -pos.y * scale.value - ky, least, close && buddy);
    return { transform: [{ translateX: kx + at.x }, { translateY: ky + at.y }, { scale: hop.value }] };
  });
  return (
    <Animated.View style={[styles.spot, style]} entering={FadeIn.duration(300)} testID={`flat-${drawing}`}>
      {drawing === 'creature' && neighbour ? (
        <Creature speciesId={neighbour.spawn.speciesId} prismatic={neighbour.spawn.prismatic === true} />
      ) : (
        <Sign drawing={drawing} size={night ? 2 * points : SIZE.place} night={night} />
      )}
    </Animated.View>
  );
});

function Creature({ speciesId, prismatic }: { speciesId: string; prismatic: boolean }) {
  const species = useGame((state) => state.content.speciesById.get(speciesId));
  // its feeling and its name are the first question of the meeting: only whoever is a friend already is known from afar
  const friend = useGame((state) => (state.player?.album[speciesId]?.purified ?? 0) > 0);
  if (!species) return null;
  return (
    <View style={middle(SIZE.creature)}>
      <Portrait species={species} size={SIZE.creature} look={friend ? 'friend' : 'shape'} prismatic={prismatic} />
    </View>
  );
}

const ICONS = { well: 'stage-well', 'dry-well': 'stage-well', home: 'slot-lantern', gate: 'tab-saga' } as const;

function Sign({ drawing, size, night }: { drawing: Drawing; size: number; night: boolean }) {
  if (drawing === 'creature') return null;
  if (drawing === 'heap')
    return (
      <View style={middle(SIZE.heap)}>
        <Heap />
      </View>
    );
  if (drawing === 'mist')
    return (
      <View style={middle(SIZE.mist)}>
        <Icon name="mist" size={SIZE.mist} />
      </View>
    );
  return (
    <>
      {drawing === 'home' ? <Glow strong={night} /> : null}
      <View style={[middle(size), drawing === 'dry-well' && styles.rests]}>
        <Svg width={size} height={size} viewBox="0 0 48 48" style={styles.shadow}>
          <Ellipse cx={26} cy={43} rx={19} ry={5.5} fill="#3a2418" fillOpacity={0.26} />
        </Svg>
        <Icon name={ICONS[drawing]} size={size} />
      </View>
    </>
  );
}

/** Snow that somebody sits under. It lies on the ground, or it would be a cloud. */
const Heap = () => (
  <Svg width={SIZE.heap} height={SIZE.heap} viewBox="0 0 48 48">
    <Ellipse cx={25} cy={37.5} rx={23} ry={5.5} fill="#35567f" fillOpacity={0.3} />
    <Path d={MOUND} fill="#ffffff" stroke="#8fb0d6" strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M3.6 37C12 32.500 20 35.500 28 31.500S41 25.500 44.400 37Q24 40.500 3.600 37Z" fill="#cfe0f4" />
    <Path d="M13 25Q15.500 17.500 21.500 15" stroke="#e3eefb" strokeWidth={2.6} strokeLinecap="round" fill="none" />
    <Path
      d="M31 8.500V14M28.200 11.200H33.800M40 14.500V18.500M38 16.500H42"
      stroke="#ffffff"
      strokeWidth={1.7}
      strokeLinecap="round"
    />
  </Svg>
);
const MOUND = 'M3 37C5 24 12 12.500 22 12.500C29 12.500 31.500 18.500 35 22C39.500 25 44 29.500 45 37Q24 41 3 37Z';

const GLOW = 132;
/** The light of home. At night it is the only one. */
function Glow({ strong }: { strong: boolean }) {
  return (
    <View style={middle(GLOW)}>
      <Svg width={GLOW} height={GLOW}>
        <Defs>
          <RadialGradient id="flat-glow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffe19a" stopOpacity={strong ? 0.95 : 0.6} />
            <Stop offset="0.4" stopColor="#ffc864" stopOpacity={strong ? 0.5 : 0.24} />
            <Stop offset="1" stopColor="#ffb347" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#flat-glow)" />
      </Svg>
    </View>
  );
}

const middle = (size: number) =>
  ({ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size }) as const;

const styles = StyleSheet.create({
  spot: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  rests: { opacity: 0.5 },
  shadow: { position: 'absolute' },
});
