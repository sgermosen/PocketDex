import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import {
  Button,
  Card,
  colours,
  Icon,
  Portrait,
  RibbonTitle,
  ROUND,
  Scroller,
  SoftEdges,
  SPACE,
  say,
  Tag,
  tellListener,
  toSay,
  useCrowded,
  useEdges,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Stuck } from './Stuck.tsx';

/** The page rises first, then the sticker comes down on it. */
const STICK_MS = 650;
/** The big button below it, the ribbon above it, and all the gaps. */
const AROUND = 188;
const NARROW = 360;

export interface FirstPageProps {
  species: Species;
  onTalk(): void;
}

/**
 * The first page of the album: a sticker, the moment that it was born from, and a question for both of them. It takes the room that it
 * needs. The friend stands above it, and on a small phone it looks out from behind.
 */
export function FirstPage({ species, onTalk }: FirstPageProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { above, below, scrolls } = useEdges();
  const [talked, setTalked] = useState(false);
  const narrow = width < NARROW;
  const crowded = useCrowded();
  const sticker = narrow ? 72 : 104;
  const gap = narrow ? 6 : SPACE.medium;

  const heard = t('encounter.card.heard', { name: species.name });
  const closing = talked ? heard : species.askTogether;

  const quiet = useRef<() => void>(undefined);
  const speak = (...lines: string[]): void => {
    quiet.current = say({ text: toSay(...lines), language });
  };
  const read = (): void => speak(species.moment, closing);
  const first = useRef({ read, readAloud, page: toSay(t('encounter.card.newPage'), species.moment, closing) });
  useEffect(() => {
    const now = first.current;
    const timer = setTimeout(() => {
      services.audio.play('new-page');
      if (now.readAloud) now.read();
      else tellListener(now.page);
    }, STICK_MS + 420);
    return () => {
      clearTimeout(timer);
      quiet.current?.();
    };
  }, []);

  return (
    <Animated.View entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}>
      <Card style={styles.card} testID="first-page">
        <View style={styles.name}>
          <RibbonTitle title={species.name} colour={species.tint[0]} />
        </View>
        <View>
          <Scroller
            style={{ maxHeight: height - insets.top - insets.bottom - AROUND }}
            contentContainerStyle={[styles.page, { gap }]}
            showsVerticalScrollIndicator={false}
            {...scrolls}
          >
            <View style={styles.middle}>
              <Tag icon="tab-album" label={t('encounter.card.newPage')} colour={colours.honey} lines={2} />
            </View>
            <View style={[styles.moment, crowded && styles.below, { gap: gap + SPACE.hair }]}>
              <Stuck after={STICK_MS} size={sticker}>
                <Portrait species={species} size={sticker} element />
              </Stuck>
              <Words kind={narrow ? 'strong' : 'story'} style={crowded ? undefined : styles.words} onPress={read}>
                {species.moment}
              </Words>
            </View>
            <Card look="felt" colour={species.tint[0]} stitched={false} style={styles.talk}>
              <Icon name={talked ? 'heart' : 'talk'} size={40} />
              <Words kind="strong" style={styles.words} onPress={read}>
                {closing}
              </Words>
            </Card>
            {talked ? null : (
              <Button
                label={t('encounter.card.talked')}
                icon="emote-hug"
                kind="secondary"
                wide
                feeling={null}
                onPress={() => {
                  setTalked(true);
                  if (readAloud) speak(heard);
                  else tellListener(heard);
                  onTalk();
                }}
                testID="meeting-talked"
              />
            )}
          </Scroller>
          <SoftEdges above={above} below={below} />
        </View>
        <PageShine run={1} delay={STICK_MS + 420} round={ROUND.large} />
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACE.medium, paddingTop: 0, marginTop: 26 },
  // sewn over the upper edge of the page
  name: { marginTop: -26 },
  page: { padding: SPACE.tiny, paddingTop: SPACE.small },
  middle: { flexDirection: 'row', justifyContent: 'center' },
  moment: { flexDirection: 'row', alignItems: 'center' },
  // very large letters need the whole width
  below: { flexDirection: 'column' },
  words: { flex: 1 },
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium },
});
