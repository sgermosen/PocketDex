import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  FirstMoments,
  Icon,
  RibbonTitle,
  ROUND,
  Scroller,
  SoftEdges,
  SPACE,
  say,
  Tag,
  toSay,
  useEdges,
  useHeading,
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

/** So much of the height always belongs to the friend itself, to its name and to the button below the card. */
const REST = 252;
/** The button on the card. It stays where it is while a long text moves above it, so that nobody misses it. */
const TALK = 66;
/** A low phone gets smaller letters, so that the question and its button are there at once. */
const LOW = 700;
/** So low that one sign has to say both: with two of them the question that belongs to these two would hide below the edge. */
const LOWEST = 600;
/** The name is sewn over the upper edge of the page. */
const OVER = 26;

/** Its page in the album: the family moment that it was born from, and a question for both of them. */
export function FriendCard({ species, friend, onTalk }: FriendCardProps) {
  const t = useText();
  const { readAloud, language, calm } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const low = height < LOW;
  const oneSign = height < LOWEST;
  const { above, below, scrolls } = useEdges();
  const page = useRef<ScrollViewInstance>(null);
  /** The card is a new page on the same screen: the reader of a phone begins at its name. */
  const heading = useHeading(species.name);
  const { isNew, duet } = friend;
  // the album remembers it at once, but the question stays until this card is closed
  const [knew] = useState(() => useGame.getState().player.album[species.id]?.talked === true);
  const [talked, setTalked] = useState(false);
  const heard = t('encounter.card.heard', { name: species.name });
  const closing = talked ? heard : knew ? species.gift : species.askTogether;
  const asks = !knew && !talked;

  const stop = useRef<() => void>(undefined);
  const speak = (...lines: string[]): void => {
    stop.current = say({ text: toSay(...lines), language });
  };
  const greeting = t(isNew ? 'encounter.card.newPage' : 'encounter.card.again');
  const together = t('encounter.card.together');
  const read = (): void => speak(species.moment, closing);
  /** Whoever cannot read has not heard yet who it is. */
  const introduce = (): void => speak(species.name, greeting, species.moment, closing);
  const first = useRef({ introduce, readAloud, isNew });
  useEffect(() => {
    const now = first.current;
    services.audio.play(now.isNew ? 'new-page' : 'sticker-press');
    if (now.readAloud) now.introduce();
    return () => stop.current?.();
  }, []);
  // in large letters the page is longer than a small phone, and the answer stands at its end
  useEffect(() => {
    if (talked) page.current?.scrollToEnd({ animated: !calm });
  }, [talked, calm]);

  return (
    <Animated.View
      style={styles.place}
      entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}
    >
      <Card style={styles.card} testID="encounter-card">
        <View style={styles.name}>
          <RibbonTitle title={species.name} colour={species.tint[0]} ref={heading} />
        </View>
        <View>
          <Scroller
            ref={page}
            style={{ maxHeight: height - insets.top - insets.bottom - REST - (asks ? TALK : 0) }}
            contentContainerStyle={[styles.page, low && styles.lowPage]}
            showsVerticalScrollIndicator={false}
            {...scrolls}
          >
            <View style={styles.tags} accessible accessibilityLabel={toSay(greeting, duet ? together : undefined)}>
              <Tag
                icon={duet && oneSign ? 'hand-in-hand' : isNew ? 'tab-album' : 'emote-hi'}
                label={greeting}
                colour={colours.honey}
                lines={2}
              />
              {duet && !oneSign ? (
                <Tag icon="hand-in-hand" label={together} colour={species.tint[1]} lines={2} />
              ) : null}
            </View>
            <Words kind={low ? 'strong' : 'story'} align="center" onPress={read}>
              {species.moment}
            </Words>
            <Card look="felt" colour={species.tint[0]} stitched={false} style={[styles.talk, low && styles.lowTalk]}>
              <Icon name={talked ? 'heart' : knew ? 'gift' : 'talk'} size={low ? 30 : 40} />
              <Words kind="strong" style={styles.words} onPress={read}>
                {closing}
              </Words>
            </Card>
          </Scroller>
          <SoftEdges above={above} below={below} />
        </View>
        {asks ? (
          <Button
            label={t('encounter.card.talked')}
            icon="emote-hug"
            kind="secondary"
            wide
            feeling={null}
            onPress={() => {
              setTalked(true);
              onTalk();
              if (readAloud) speak(heard);
            }}
            style={styles.asks}
            testID="encounter-talked"
          />
        ) : null}
        {isNew ? <PageShine run={1} delay={700} round={ROUND.large} /> : null}
        {/* where the button was, the words lie now, and a touch on them reads everything once more */}
        {talked ? <FirstMoments /> : null}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { paddingTop: OVER },
  card: { padding: SPACE.medium, paddingTop: 0 },
  name: { marginTop: -OVER },
  page: { gap: SPACE.medium, padding: SPACE.tiny, paddingTop: SPACE.small },
  tags: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
  // a patch on the page: a shadow would be cut off at the edge of the window
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium, boxShadow: 'none' },
  lowPage: { gap: SPACE.small, paddingTop: SPACE.tiny },
  lowTalk: { gap: SPACE.small, padding: SPACE.small },
  words: { flex: 1 },
  asks: { marginTop: SPACE.small, marginHorizontal: SPACE.tiny },
});
