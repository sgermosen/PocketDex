import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colours, Icon, IconButton, SHADOW, useText } from '../../ui/index.ts';
import type { Spot } from '../room.ts';

export interface AgainProps {
  /** Middle. */
  at: Spot;
  size: number;
  showing: boolean;
  onPress(): void;
}

/** While something is shown an eye says "look". Then it becomes the button that shows it once more. */
export function Again({ at, size, showing, onPress }: AgainProps) {
  const t = useText();
  const place = { left: at.x - size / 2, top: at.y - size / 2 };
  if (showing)
    return (
      <View
        style={[styles.eye, place, { width: size, height: size, borderRadius: size / 2 }]}
        pointerEvents="none"
        aria-hidden
      >
        <Icon name="sign-eye" size={size * 0.57} color={colours.ink} />
      </View>
    );
  return (
    <Animated.View style={[styles.button, place]} entering={FadeIn.duration(240)}>
      <IconButton icon="sign-again" label={t('games.again')} size={size} onPress={onPress} testID="game-again" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: { position: 'absolute' },
  eye: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,250,238,0.72)',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.stitch,
    boxShadow: SHADOW.low,
  },
});
