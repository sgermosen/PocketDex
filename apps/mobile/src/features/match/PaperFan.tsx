import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colours, ELEMENT_COLOURS, ElementBadge, glide, Icon, mix, SHADOW, useText, useTheme } from '../../ui/index.ts';
import type { Fan } from './beats.ts';
import { SIGN } from './people.ts';

export interface PaperFanProps {
  fan: Fan;
  /** What this wind does to the friend on the rug. */
  effect: 'soft' | 'plain' | 'prickly';
  size: number;
}

/** Five ribs of folded paper. The better the hug, the more of them open. */
const RIBS = [0, 1, 2, 3, 4];
const OPENS = { miss: 1, nice: 3, great: 4, perfect: 5 } as const;
/** Degrees between two ribs. */
const STEP = 30;

/** Holds the wind of a guest. Its element stands on it, and a sign says how it will feel. */
export function PaperFan({ fan, effect, size }: PaperFanProps) {
  const t = useText();
  const { accent, calm } = useTheme();
  const open = useSharedValue(1);
  const wind = useSharedValue(0);
  const { element, hug, move } = fan;
  const ribs = hug ? OPENS[hug] : 1;
  useEffect(() => {
    open.value = glide(ribs, calm, 'pop');
  }, [ribs, calm, open]);
  const blows = hug === null && !calm;
  useEffect(() => {
    if (!blows) {
      wind.value = withTiming(0, { duration: 160 });
      return;
    }
    const half = move === 'whirl' ? 190 : 330;
    wind.value = withRepeat(
      withSequence(withTiming(1, { duration: half }), withTiming(-1, { duration: half })),
      -1,
      true,
    );
    return () => {
      wind.value = 0;
    };
  }, [blows, move, wind]);
  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${wind.value * (move === 'whirl' ? 7 : 4)}deg` }] }));
  const ground = mix(ELEMENT_COLOURS[element].main, colours.paperLight, 0.72);
  const sign = SIGN[effect];
  const small = Math.round(size * 0.36);
  return (
    <View
      style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: ground }]}
      testID={`fan-${hug ?? 'closed'}`}
    >
      <Animated.View style={[styles.hand, { width: size, height: size }, sway]}>
        {RIBS.map((rib) => (
          <Rib
            key={rib}
            rib={rib}
            open={open}
            size={size * 0.74}
            paper={rib % 2 ? colours.paperLight : accent.face}
            edge={accent.rim}
          />
        ))}
        <Svg width={14} height={14} viewBox="0 0 14 14" style={styles.pin} aria-hidden>
          <Circle cx={7} cy={7} r={5.6} fill={colours.honey} stroke={colours.honeyDeep} strokeWidth={2} />
        </Svg>
      </Animated.View>
      <View style={styles.element}>
        <ElementBadge element={element} size={small + 6} label={t(`common.element.${element}`)} />
      </View>
      {sign ? (
        <View style={[styles.sign, { width: small + 8, height: small + 8 }]}>
          <Icon name={sign} size={small} />
        </View>
      ) : null}
    </View>
  );
}

interface RibProps {
  rib: number;
  open: ReturnType<typeof useSharedValue<number>>;
  size: number;
  paper: string;
  edge: string;
}
function Rib({ rib, open, size, paper, edge }: RibProps) {
  // whoever has not opened yet lies below the last one that has
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(Math.min(rib, open.value - 1) - (open.value - 1) / 2) * STEP}deg` }],
  }));
  return (
    <Animated.View style={[styles.rib, { width: size * 0.62, height: size }, turn]}>
      <Svg width={size * 0.62} height={size} viewBox="0 0 62 100" aria-hidden>
        <Path
          d="M31 99L4.6 14.6Q17 3.4 31 3.4T57.4 14.6Z"
          fill={paper}
          stroke={edge}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Path d="M31 96V6" stroke={edge} strokeOpacity={0.35} strokeWidth={2} />
        <Path
          d="M11 24Q31 12 51 24"
          fill="none"
          stroke={edge}
          strokeOpacity={0.3}
          strokeWidth={3}
          strokeDasharray="5 4"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  disc: { borderWidth: 4, borderColor: colours.paperLight, boxShadow: SHADOW.float },
  hand: { position: 'absolute', left: -4, top: -4, alignItems: 'center', transformOrigin: '50% 84%' },
  rib: { position: 'absolute', bottom: '14%', transformOrigin: '50% 100%' },
  pin: { position: 'absolute', bottom: '10%' },
  // beside the handle: above them the ribs need the room
  element: { position: 'absolute', left: -14, bottom: -8 },
  sign: {
    position: 'absolute',
    right: -14,
    bottom: -8,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
});
