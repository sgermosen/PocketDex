/** The campfire on a phone without the 3D picture: a drawn fire whose light breathes, and around it everybody who sits there in the other one. */
import type { AvatarLook } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';
import type { StageCreature } from '../../contracts/stage.ts';
import { useGame } from '../../state/index.ts';
import { Icon, KeeperMedallion, Portrait, useBigScreen, useTheme } from '../../ui/index.ts';
import { shadow } from '../../ui/theme/colour-math.ts';
import { faceAt, MOST_SEATS, seatsFor } from './friends.ts';

const FIRE = 168;
/** From the top of the drawing to the foot of the fire. */
const FOOT = 140;
const WIDTH = 324;
const HEIGHT = 236;
/** Half a phone would be a spark on a tablet. */
const LARGE = 1.7;

export function PaintedFire({ keeper, friends }: { keeper: AvatarLook; friends: readonly StageCreature[] }) {
  const { calm, realm } = useTheme();
  const { speciesById } = useGame((g) => g.content);
  const scale = useBigScreen() ? LARGE : 1;
  const guests = friends.flatMap(({ key, speciesId, prismatic = false }) => {
    const species = speciesById.get(speciesId);
    return species ? [{ key, species, prismatic }] : [];
  });
  const round = [null, ...guests].slice(0, MOST_SEATS);
  const face = faceAt(round.length);
  const seats = seatsFor(round.length);
  return (
    <View style={{ width: WIDTH * scale, height: HEIGHT * scale }} aria-hidden testID="painted-fire">
      <Light calm={calm} scale={scale} />
      <Svg
        width={WIDTH * scale}
        height={HEIGHT * scale}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={StyleSheet.absoluteFill}
      >
        {/* a small island: nobody sits in the sky */}
        <Ellipse cx={WIDTH / 2} cy={FOOT + 39} rx={WIDTH / 2 - 3} ry={56} fill={shadow(realm.ground, 0.3)} />
        <Ellipse cx={WIDTH / 2} cy={FOOT + 30} rx={WIDTH / 2} ry={56} fill={realm.ground} />
        <Ellipse cx={WIDTH / 2} cy={FOOT + 14} rx={118} ry={34} fill="#ffd88a" opacity={0.45} />
      </Svg>
      <View style={[styles.fire, { left: ((WIDTH - FIRE) / 2) * scale }]}>
        <Icon name="campfire" size={FIRE * scale} />
      </View>
      {round.map((guest, i) => {
        const { x, y } = seats[i]!;
        const place = { left: (WIDTH / 2 + x - face / 2) * scale, top: (FOOT + y - face / 2) * scale };
        return (
          <Animated.View
            key={guest?.key ?? 'keeper'}
            style={[styles.seat, place]}
            entering={
              calm
                ? FadeIn.duration(250)
                : ZoomIn.delay(200 + i * 130)
                    .springify()
                    .damping(13)
                    .stiffness(220)
            }
          >
            {guest ? (
              <Portrait species={guest.species} prismatic={guest.prismatic} size={face * scale} />
            ) : (
              <KeeperMedallion avatar={keeper} size={face * scale} label="" />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

function Light({ calm, scale }: { calm: boolean; scale: number }) {
  const flicker = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    // uneven lengths look like a fire, even ones would look like a machine
    flicker.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 230 }),
        withTiming(0.35, { duration: 370 }),
        withTiming(0.8, { duration: 290 }),
        withTiming(0, { duration: 480 }),
      ),
      -1,
    );
    return () => {
      flicker.value = 0;
    };
  }, [calm, flicker]);
  const light = useAnimatedStyle(() => ({
    opacity: 0.8 + flicker.value * 0.2,
    transform: [{ scale: 1 + flicker.value * 0.05 }],
  }));
  const size = FIRE * 1.9 * scale;
  const at = { width: size, height: size, left: (WIDTH * scale - size) / 2, top: (FIRE * scale - size) / 2 };
  return <Animated.View style={[styles.light, at, light]} />;
}

const styles = StyleSheet.create({
  light: {
    position: 'absolute',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,214,128,0.95) 0%, rgba(255,184,92,0.5) 38%, rgba(255,160,80,0.14) 58%, rgba(255,160,80,0) 70%)',
  },
  fire: { position: 'absolute', top: 0 },
  seat: { position: 'absolute' },
});
