import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomOut } from 'react-native-reanimated';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { Button, Card, colours, Icon, Portrait, SPACE, say, Tag, useText, useTheme, Words } from '../../ui/index.ts';
import { Stuck } from './Stuck.tsx';

/** The panel rises first, then the sticker comes down on it. */
const STICK_MS = 500;
const STICKER = 104;

export interface FirstPageProps {
  species: Species;
  onTalk(): void;
}

/** The first page of the album: its sticker is pressed on, below it the moment that it was born from and a question for both of them. */
export function FirstPage({ species, onTalk }: FirstPageProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const [talked, setTalked] = useState(false);
  const [shines, setShines] = useState(0);
  const read = (): void => void say({ text: `${species.moment} ${species.askTogether}`, language });
  const first = useRef({ read, readAloud });
  useEffect(() => {
    const { read, readAloud } = first.current;
    const timer = setTimeout(() => {
      services.audio.play('new-page');
      setShines(1);
      if (readAloud) read();
    }, STICK_MS + 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.page} testID="first-page">
      <View style={styles.head}>
        <Stuck after={STICK_MS} size={STICKER}>
          <Portrait species={species} size={STICKER} element />
        </Stuck>
        <View style={styles.names}>
          <Words kind="title" lines={1} minimumFontScale={0.7}>
            {species.name}
          </Words>
          <Tag icon="tab-album" label={t('encounter.card.newPage')} colour={colours.honey} />
        </View>
      </View>
      <Words kind="story" onPress={read}>
        {species.moment}
      </Words>
      <Card look="felt" colour={species.tint[0]} stitched={false} style={styles.talk}>
        <Icon name={talked ? 'heart' : 'talk'} size={40} />
        <Words kind="strong" style={styles.question} onPress={read}>
          {talked ? t('encounter.card.heard', { name: species.name }) : species.askTogether}
        </Words>
      </Card>
      {talked ? null : (
        <Animated.View entering={FadeIn.duration(200)} exiting={calm ? undefined : ZoomOut.duration(160)}>
          <Button
            label={t('encounter.card.talked')}
            icon="emote-hug"
            kind="secondary"
            feeling={null}
            onPress={() => {
              setTalked(true);
              onTalk();
            }}
            testID="meeting-talked"
          />
        </Animated.View>
      )}
      {shines ? <PageShine run={shines} round={20} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: SPACE.medium },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal },
  names: { flex: 1, gap: SPACE.tiny, alignItems: 'flex-start' },
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium },
  question: { flex: 1 },
});
