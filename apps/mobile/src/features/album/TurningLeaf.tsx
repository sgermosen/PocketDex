import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ROUND, useTheme } from '../../ui/index.ts';
import type { Turn } from './use-turning.ts';

export interface TurningLeafProps {
  page: number;
  turn: Turn;
  /** Lies below the one that is being turned. */
  beneath: boolean;
  /** One of the two that are being turned. */
  moves: boolean;
  /** The page below this one. When that one is turned already, this one has gone: whoever leafs quickly does not see it again. */
  below: number | null;
  /** Which corners are folded: only where there is another page. */
  corners: { back: boolean; next: boolean };
  /** Size of the folds. */
  fold: number;
  children: React.ReactNode;
}

/**
 * Holds one leaf and turns it around the edge that is opposite to the finger, towards whoever is looking: a positive depth, so that it stays in
 * front of the page beneath on both systems.
 */
export function TurningLeaf({ page, turn, beneath, moves, below, corners, fold, children }: TurningLeafProps) {
  const { calm } = useTheme();
  const { page: turned, amount, way, distance } = turn;
  const sheet = useAnimatedStyle(() => {
    const a = turned.value === page ? amount.value : 0;
    if (below !== null && turned.value === below) return { opacity: 0 };
    if (calm) return { opacity: 1 - a };
    return {
      opacity: a > 0.86 ? Math.max(0, (1 - a) / 0.14) : 1,
      transformOrigin: way.value > 0 ? 'left center' : 'right center',
      transform: [{ perspective: distance }, { rotateY: `${-way.value * a * 94}deg` }],
    };
  });
  /** The page that goes up turns away from the lamp, the one beneath comes out of its shadow. */
  const shade = useAnimatedStyle(() => {
    if (calm) return { opacity: 0 };
    if (turned.value === page) return { opacity: amount.value * 0.3 };
    return { opacity: beneath ? (1 - amount.value) * 0.34 : 0 };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, sheet]}
      // A finger that comes now means the book, and no sticker that goes away beneath it. And nobody can hear what lies below
      pointerEvents={moves ? 'none' : 'auto'}
      aria-hidden={beneath}
      importantForAccessibility={beneath ? 'no-hide-descendants' : 'auto'}
    >
      {children}
      {corners.next ? <Corner side="right" size={fold} /> : null}
      {corners.back ? <Corner side="left" size={fold} /> : null}
      <Animated.View style={[styles.shade, shade]} />
    </Animated.View>
  );
}

/** The paper is turned up a little: whoever sees it wants to pull. */
const Corner = ({ side, size }: { side: 'left' | 'right'; size: number }) => (
  <View style={[styles.corner, side === 'right' ? styles.right : styles.left]} aria-hidden>
    <Svg width={size} height={size} viewBox="0 0 30 30">
      <Path d="M30 0V30H0Z" fill="#e9d3a4" />
      <Path d="M30 0L0 30L1 10Q2 1 12 0Z" fill="#4a2a12" fillOpacity={0.13} />
      <Path
        d="M29.4 0.6L0.6 29.4V11Q0.6 5 6.4 4.6Q20 4 29.4 0.6Z"
        fill="#fff6e0"
        stroke="#dcc08a"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </Svg>
  </View>
);

const styles = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, borderRadius: ROUND.medium, backgroundColor: '#4a2a12', pointerEvents: 'none' },
  corner: { position: 'absolute', bottom: 0, overflow: 'hidden', pointerEvents: 'none' },
  right: { right: 0, borderBottomRightRadius: ROUND.medium },
  left: { left: 0, borderBottomLeftRadius: ROUND.medium, transform: [{ scaleX: -1 }] },
});
