import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { colours, useText, useTheme, Words } from '../../ui/index.ts';

/** Width of a letter, as a share of its height. */
const LETTER = 0.6;
/** Points of light around each letter. An iPhone draws nothing outside of the box of a text, so the box is that much larger. */
const GLOW = 18;

/** The name of the game on the dark, letter by letter, as if the new light was writing it. */
export function GlowingName({ beside }: { beside: number }) {
  const t = useText();
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const name = t('common.word.game');
  const size = Math.min(58, Math.floor((width - beside * 2) / (name.length * LETTER)));
  return (
    <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name}>
      {[...name].map((letter, i) => (
        <Animated.View
          key={i}
          entering={
            calm
              ? FadeIn.duration(400)
              : ZoomIn.delay(i * 70)
                  .springify()
                  .damping(12)
                  .stiffness(220)
          }
        >
          <Words
            kind="display"
            color={colours.cream}
            maxFontSizeMultiplier={1}
            accessibilityRole="none"
            style={[styles.letter, { fontSize: size, lineHeight: Math.round(size * 1.24) }]}
          >
            {letter}
          </Words>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', justifyContent: 'center', alignSelf: 'center' },
  letter: {
    textShadowColor: 'rgba(255,176,64,0.95)',
    textShadowRadius: GLOW,
    textShadowOffset: { width: 0, height: 0 },
    padding: GLOW,
    margin: -GLOW,
  },
});
