import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  hush,
  Icon,
  RibbonTitle,
  ROUND,
  SoftEdges,
  SPACE,
  say,
  Tag,
  useEdges,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Purified } from './beats.ts';

export interface FriendCardProps {
  species: Species;
  friend: Purified;
  /** They have talked: hearts for everybody. */
  onTalk(): void;
}

/** So much of the height always belongs to the friend itself and to the button below the card. */
const REST = 236;

/** Its page in the album: the family moment that it was born from, and a question for both of them. */
export function FriendCard({ species, friend, onTalk }: FriendCardProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { above, below, scrolls } = useEdges();
  const { isNew, duet } = friend;
  // the album remembers it at once, but the question stays until this card is closed
  const [knew] = useState(() => useGame.getState().player.album[species.id]?.talked === true);
  const [talked, setTalked] = useState(false);
  const closing = knew ? species.gift : species.askTogether;

  const read = (): void => void say({ text: `${species.moment} ${closing}`, language });
  const first = useRef({ read, readAloud, isNew });
  useEffect(() => {
    const now = first.current;
    services.audio.play(now.isNew ? 'new-page' : 'sticker-press');
    if (now.readAloud) now.read();
    return hush;
  }, []);

  return (
    <Animated.View entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}>
      <Card style={styles.card} testID="encounter-card">
        <View style={styles.name}>
          <RibbonTitle title={species.name} colour={species.tint[0]} />
        </View>
        <View>
          <ScrollView
            style={{ maxHeight: height - insets.top - insets.bottom - REST }}
            contentContainerStyle={styles.page}
            showsVerticalScrollIndicator={false}
            {...scrolls}
          >
            <View style={styles.tags}>
              {isNew ? (
                <Tag icon="tab-album" label={t('encounter.card.newPage')} colour={colours.honey} />
              ) : (
                <Tag icon="emote-hi" label={t('encounter.card.again')} colour={colours.honey} />
              )}
              {duet ? <Tag icon="hand-in-hand" label={t('encounter.card.together')} colour={species.tint[1]} /> : null}
            </View>
            <Words kind="story" align="center" onPress={read}>
              {species.moment}
            </Words>
            <Card look="felt" colour={species.tint[0]} stitched={false} style={styles.talk}>
              <Icon name={talked ? 'heart' : knew ? 'gift' : 'talk'} size={40} />
              <Words kind="strong" style={styles.words} onPress={read}>
                {talked ? t('encounter.card.heard', { name: species.name }) : closing}
              </Words>
            </Card>
            {knew || talked ? null : (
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
                testID="encounter-talked"
              />
            )}
          </ScrollView>
          <SoftEdges above={above} below={below} />
        </View>
        {isNew ? <PageShine run={1} delay={700} round={ROUND.large} /> : null}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACE.medium, paddingTop: 0 },
  // sewn over the upper edge of the page
  name: { marginTop: -26 },
  page: { gap: SPACE.medium, padding: SPACE.tiny, paddingTop: SPACE.small },
  tags: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium },
  words: { flex: 1 },
});
