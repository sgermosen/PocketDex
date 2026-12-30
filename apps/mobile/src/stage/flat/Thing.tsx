import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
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
  night,
  onHop,
}: {
  thing: Standing;
  place: Place;
  /** Points across. */
  keeper: number;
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
    const at = besideKeeper(pos.x * scale.value - kx, -pos.y * scale.value - ky, least);
    return { transform: [{ translateX: kx + at.x }, { translateY: ky + at.y }, { scale: hop.value }] };
  });
  return (
    <Animated.View style={[styles.spot, style]} entering={FadeIn.duration(300)} testID={`flat-${drawing}`}>
      {drawing === 'creature' && neighbour ? (
        <Creature speciesId={neighbour.spawn.speciesId} prismatic={neighbour.spawn.prismatic === true} />
      ) : (
        <Sign drawing={drawing} night={night} />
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

function Sign({ drawing, night }: { drawing: Drawing; night: boolean }) {
  if (drawing === 'creature') return null;
  if (drawing === 'heap')
    return (
      <View style={[middle(SIZE.heap), styles.snow]}>
        <View style={styles.heap} />
        <View style={styles.smallHeap} />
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
      <View style={[middle(SIZE.place), drawing === 'dry-well' && styles.rests]}>
        <Svg width={SIZE.place} height={SIZE.place} style={styles.shadow}>
          <Ellipse cx={26} cy={43} rx={19} ry={5.5} fill="#3a2418" fillOpacity={0.26} />
        </Svg>
        <Icon name={ICONS[drawing]} size={SIZE.place} />
      </View>
    </>
  );
}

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
  snow: { justifyContent: 'flex-end' },
  heap: {
    height: 26,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
    backgroundColor: '#ffffff',
    boxShadow: 'inset -3px -5px 6px rgba(120,160,205,0.45), 1px 3px 5px rgba(50,80,120,0.35)',
  },
  smallHeap: {
    position: 'absolute',
    left: 11,
    bottom: 17,
    width: 21,
    height: 16,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    backgroundColor: '#ffffff',
  },
});
