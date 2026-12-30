import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { colours, Portrait, SPACE, say, Tag, toSay, useText, useTheme, Words } from '../../ui/index.ts';
import type { Friend } from './friends.ts';

/** Who has climbed out of the pot, and the little moment that it was born from. */
export function Newcomer({ friend: { creature, species, name }, isNew }: { friend: Friend; isNew: boolean }) {
  const t = useText();
  const { calm, language, readAloud } = useTheme();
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
        <Portrait species={species} size={64} prismatic={creature.prismatic} element />
        <View style={styles.words}>
          <Words kind="title" lines={1}>
            {name}
          </Words>
          {isNew ? <Tag icon="tab-album" label={t('garden.hatched.newPage')} colour={colours.honey} /> : null}
        </View>
      </View>
      <Words>{species.moment}</Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.small },
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.tiny },
});
