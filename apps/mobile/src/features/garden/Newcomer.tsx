import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { colours, Portrait, SPACE, say, Tag, toSay, useText, useTheme, Words } from '../../ui/index.ts';
import type { Friend } from './friends.ts';

/** On lower phones the words need the room, and the friend itself stands right above them. */
const LOW = 640;

/** Who has climbed out of the pot, and the little moment that it was born from. */
export function Newcomer({ friend: { creature, species, name }, isNew }: { friend: Friend; isNew: boolean }) {
  const t = useText();
  const { calm, language, readAloud } = useTheme();
  const low = useWindowDimensions().height < LOW;
  const words = toSay(name, isNew ? t('garden.hatched.newPage') : '', species.moment);
  const first = useRef({ words, language, readAloud, isNew });
  useEffect(() => {
    const now = first.current;
    services.audio.play(now.isNew ? 'new-page' : 'sticker-press');
    AccessibilityInfo.announceForAccessibility(now.words);
    return now.readAloud ? say({ text: now.words, language: now.language }) : undefined;
  }, []);
  return (
    <Animated.View
      style={styles.card}
      entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}
      testID="newcomer"
    >
      <View style={styles.top}>
        {low ? null : <Portrait species={species} size={64} prismatic={creature.prismatic} element />}
        <View style={low ? styles.line : styles.words}>
          <Words kind="title" lines={1} style={styles.name}>
            {name}
          </Words>
          {isNew ? <Tag icon="tab-album" label={t('garden.hatched.newPage')} colour={colours.honey} /> : null}
        </View>
      </View>
      <Words kind={low ? 'label' : 'body'}>{species.moment}</Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.small },
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.tiny },
  line: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.small },
  name: { flexShrink: 1 },
});
