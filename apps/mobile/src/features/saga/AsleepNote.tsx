import type { RealmDef } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import { Card, Icon, SPACE, say, useText, useTheme, Words } from '../../ui/index.ts';

/** Long enough to read it aloud together. */
const STAYS = 7000;

/**
 * A paper that comes out from under the shelf and says when a globe wakes up. It is no toast: the names of two globes
 * in one sentence need four lines on a small phone, and a toast has three.
 */
export function AsleepNote({ realm, onGone }: { realm: RealmDef; onGone: () => void }) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const before = useGame((g) => (realm.unlockAfter ? g.content.realmById.get(realm.unlockAfter)?.name : undefined));
  const text = before
    ? t('saga.asleep.text', { globe: realm.name, before })
    : t('saga.asleep.alone', { globe: realm.name });
  useEffect(() => {
    if (readAloud) say({ text, language });
  }, [readAloud, text, language]);
  useEffect(() => {
    const timer = setTimeout(onGone, STAYS);
    return () => clearTimeout(timer);
  }, [onGone]);
  return (
    <Animated.View {...(calm ? {} : { entering: FadeInUp.duration(220) })} exiting={FadeOut.duration(180)}>
      <Card style={styles.note} testID="asleep">
        <Icon name="moon" size={38} />
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Words kind="strong">{text}</Words>
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.medium },
  words: { flexShrink: 1 },
});
