import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { colours, ROUND, useTheme } from '../../ui/index.ts';
import type { Turn } from './use-turning.ts';

export interface TurningLeafProps {
  page: number;
  turn: Turn;
  /** Lies below the one that is being turned. */
  beneath: boolean;
  /** Which corners are folded: only where there is another page. */
  corners: { back: boolean; next: boolean };
  children: React.ReactNode;
}

/**
 * Holds one leaf and turns it around the edge that is opposite to the finger, towards whoever is looking: a positive depth, so that it stays in
 * front of the page beneath on both systems.
 */
export function TurningLeaf({ page, turn, beneath, corners, children }: TurningLeafProps) {
  const { calm } = useTheme();
  const { page: turned, amount, way } = turn;
  const sheet = useAnimatedStyle(() => {
    const a = turned.value === page ? amount.value : 0;
    if (calm) return { opacity: 1 - a };
    return {
      opacity: a > 0.86 ? Math.max(0, (1 - a) / 0.14) : 1,
      transformOrigin: way.value > 0 ? 'left center' : 'right center',
      transform: [{ perspective: 1500 }, { rotateY: `${-way.value * a * 94}deg` }],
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
      // nobody can touch or hear what lies below
      pointerEvents={beneath ? 'none' : 'auto'}
      aria-hidden={beneath}
      importantForAccessibility={beneath ? 'no-hide-descendants' : 'auto'}
    >
      {children}
      {corners.next ? <Corner side="right" /> : null}
      {corners.back ? <Corner side="left" /> : null}
      <Animated.View style={[styles.shade, shade]} />
    </Animated.View>
  );
}

const FOLD = 30;
/** The paper curls up a little: whoever sees it wants to pull. */
const Corner = ({ side }: { side: 'left' | 'right' }) => (
  <View style={[styles.corner, side === 'right' ? styles.right : styles.left]} aria-hidden>
    <Svg width={FOLD} height={FOLD} viewBox="0 0 30 30">
      <Path d="M30 0V30H0Z" fill={colours.paperDeep} />
      <Path d="M30 0Q21 12 25 25Q12 21 0 30L3.4 7.4Q4 3.6 7.6 3.2Z" fill="#4a2a12" fillOpacity={0.16} />
      <Path d="M30 0L9.6 6.4Q6 7.6 5.4 11.4L0 30Z" fill={colours.paper} stroke={colours.paperEdge} strokeWidth={1.4} />
    </Svg>
  </View>
);

const styles = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, borderRadius: ROUND.medium, backgroundColor: '#4a2a12', pointerEvents: 'none' },
  corner: { position: 'absolute', bottom: 0, width: FOLD, height: FOLD, overflow: 'hidden', pointerEvents: 'none' },
  right: { right: 0, borderBottomRightRadius: ROUND.medium },
  left: { left: 0, borderBottomLeftRadius: ROUND.medium, transform: [{ scaleX: -1 }] },
});
