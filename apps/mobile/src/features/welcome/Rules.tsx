import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  Icon,
  SoftEdges,
  SPACE,
  useCrowded,
  useEdges,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';

/** Sentence 1 of the safety concept, one picture for each part. The pictures are for whoever cannot read it. */
export const RULES = [
  { icon: 'look-up', text: 'onboarding.door.eyes' },
  { icon: 'hand-in-hand', text: 'onboarding.door.hands' },
  { icon: 'stand-still', text: 'onboarding.door.still' },
] as const satisfies ReadonlyArray<{ icon: IconName; text: string }>;

const FIRST_MS = 900;
const EACH_MS = 650;
/** Milliseconds until a picture comes: one after the other, so that each of them is seen. */
export const comesAfter = (which: number): number => FIRST_MS + which * EACH_MS;

/** Eyes up, hand in hand, stand still. With very large letters the card gives way to the question below it, and a finger pulls it. */
export function Rules({ picture }: { picture: number }) {
  const t = useText();
  const { calm } = useTheme();
  const crowded = useCrowded();
  const { above, below, scrolls } = useEdges();
  const all = RULES.map(({ icon, text }, i) => (
    <Animated.View
      key={icon}
      style={styles.rule}
      entering={
        calm
          ? FadeIn.delay(comesAfter(i)).duration(300)
          : ZoomIn.delay(comesAfter(i)).springify().damping(13).stiffness(240)
      }
    >
      <Icon name={icon} size={picture} />
      <Words kind="button" style={styles.words}>
        {t(text)}
      </Words>
    </Animated.View>
  ));
  if (!crowded) return <Card style={styles.card}>{all}</Card>;
  return (
    <Card style={styles.low}>
      <View style={styles.window}>
        <ScrollView
          style={styles.window}
          contentContainerStyle={styles.close}
          alwaysBounceVertical={false}
          showsVerticalScrollIndicator={false}
          {...scrolls}
        >
          {all}
        </ScrollView>
        <SoftEdges above={above} below={below} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.small, paddingVertical: SPACE.medium },
  low: { flexShrink: 1, paddingVertical: SPACE.small },
  window: { flexGrow: 0, flexShrink: 1 },
  close: { gap: SPACE.tiny },
  rule: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, color: colours.ink },
});
