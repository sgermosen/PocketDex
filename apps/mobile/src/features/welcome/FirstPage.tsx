import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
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
  SPACE,
  say,
  Tag,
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
  /** Points above the page that belong to the friend itself. */
  beside: number;
  onTalk(): void;
}

/** The first page of the album: a sticker, the moment that it was born from, and a question for both of them. */
export function FirstPage({ species, beside, onTalk }: FirstPageProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [talked, setTalked] = useState(false);
  const narrow = width < NARROW;
  const sticker = narrow ? 72 : 104;
  const gap = narrow ? 6 : SPACE.medium;

  const quiet = useRef<() => void>(undefined);
  const read = (): void => {
    quiet.current = say({ text: `${species.moment} ${species.askTogether}`, language });
  };
  const first = useRef({ read, readAloud });
  useEffect(() => {
    const now = first.current;
    const timer = setTimeout(() => {
      services.audio.play('new-page');
      if (now.readAloud) now.read();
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
        <ScrollView
          style={{ maxHeight: height - insets.top - insets.bottom - AROUND - beside }}
          contentContainerStyle={[styles.page, { gap }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.middle}>
            <Tag icon="tab-album" label={t('encounter.card.newPage')} colour={colours.honey} />
          </View>
          <View style={[styles.moment, { gap: gap + SPACE.hair }]}>
            <Stuck after={STICK_MS} size={sticker}>
              <Portrait species={species} size={sticker} element />
            </Stuck>
            <Words kind={narrow ? 'strong' : 'story'} style={styles.words} onPress={read}>
              {species.moment}
            </Words>
          </View>
          <Card look="felt" colour={species.tint[0]} stitched={false} style={styles.talk}>
            <Icon name={talked ? 'heart' : 'talk'} size={40} />
            <Words kind="strong" style={styles.words} onPress={read}>
              {talked ? t('encounter.card.heard', { name: species.name }) : species.askTogether}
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
                onTalk();
              }}
              testID="meeting-talked"
            />
          )}
        </ScrollView>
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
  words: { flex: 1 },
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium },
});
