import type { RealmDef } from '@game/core';
import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import { Card, feel, Icon, SPACE, say, useListens, useText, useTheme, Words } from '../../ui/index.ts';

/** Long enough to read it aloud together, and longer when a voice has to come to its end. */
const STAYS = { read: 7000, aloud: 11_000 } as const;

export interface AsleepNoteProps {
  realm: RealmDef;
  /** Goes up with every touch on the globe: the note begins its time again. */
  at: number;
  onGone: () => void;
}

/**
 * A paper that comes out from under the shelf and says when a globe wakes up. It is no toast: the names of two globes
 * in one sentence need four lines on a small phone, and a toast has three. Touch it to hear it.
 */
export function AsleepNote({ realm, at, onGone }: AsleepNoteProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const listens = useListens();
  const before = useGame((g) => (realm.unlockAfter ? g.content.realmById.get(realm.unlockAfter)?.name : undefined));
  const text = before
    ? t('saga.asleep.text', { globe: realm.name, before })
    : t('saga.asleep.alone', { globe: realm.name });
  const stop = useRef<() => void>(undefined);
  const read = useCallback(() => {
    stop.current = say({ text, language });
  }, [text, language]);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text);
    if (readAloud) read();
    return () => stop.current?.();
  }, [readAloud, read, text]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: one more touch, and its time begins again
  useEffect(() => {
    const timer = setTimeout(onGone, listens ? STAYS.aloud : STAYS.read);
    return () => clearTimeout(timer);
  }, [onGone, listens, at]);
  return (
    <Animated.View {...(calm ? {} : { entering: FadeInUp.duration(220) })} exiting={FadeOut.duration(180)}>
      <Pressable
        accessible={false}
        onPress={() => {
          feel.tap();
          read();
        }}
      >
        <Card style={styles.note} testID="asleep">
          <Icon name="moon" size={38} />
          <View style={styles.words}>
            <Words kind="strong">{text}</Words>
          </View>
        </Card>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // maxWidth: on a phone a row in the middle is as wide as its picture and its words together, also where that is wider than the screen
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    paddingVertical: SPACE.medium,
    maxWidth: '100%',
  },
  words: { flexShrink: 1 },
});
