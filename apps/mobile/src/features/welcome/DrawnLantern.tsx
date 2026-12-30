import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Icon, useTheme, Wick } from '../../ui/index.ts';

/** Points. As large as the lantern of the 3D picture. */
export const lanternSize = (width: number, height: number): number =>
  Math.round(Math.min(320, width * 0.54, height * 0.27));

/** Where the flame sits in the drawing, and how large it is there. */
const FLAME = { middle: 0.55, size: 0.54 };

/** The lantern of phones without the 3D picture. Awake, it is the living Wick who looks out of it. */
export function DrawnLantern({ size, lit = true }: { size: number; lit?: boolean }) {
  const { calm } = useTheme();
  const flame = Math.round(size * FLAME.size);
  return (
    <View style={{ width: size, height: size }} testID="lantern-drawn">
      <Icon name={lit ? 'light' : 'lantern-asleep'} size={size} />
      {lit ? (
        <Animated.View
          style={[styles.flame, { left: (size - flame) / 2, top: size * FLAME.middle - flame / 2 }]}
          entering={calm ? FadeIn.duration(300) : ZoomIn.springify().damping(9).stiffness(200)}
        >
          <Wick size={flame} face="laughing" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ flame: { position: 'absolute' } });
