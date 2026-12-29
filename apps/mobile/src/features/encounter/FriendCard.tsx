import type { Species } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PageShine } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Card, colours, Icon, Portrait, SPACE, say, Tag, useText, useTheme, Words } from '../../ui/index.ts';
import type { Purified } from './beats.ts';

export interface FriendCardProps {
  species: Species;
  friend: Purified;
  /** They have talked: hearts for everybody. */
  onTalk(): void;
}

/** Its page in the album: the family moment that it was born from, and a question for both of them. */
export function FriendCard({ species, friend, onTalk }: FriendCardProps) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const { isNew, duet, creature } = friend;
  // the album knows it at once, but the question stays until this card is closed
  const [knew] = useState(() => useGame.getState().player.album[species.id]?.talked === true);
  const [talked, setTalked] = useState(false);
  const closing = knew ? species.gift : species.askTogether;

  const read = (): void => void say({ text: `${species.moment} ${closing}`, language });
  const first = useRef({ read, readAloud, isNew });
  useEffect(() => {
    const { read, readAloud, isNew } = first.current;
    services.audio.play(isNew ? 'new-page' : 'sticker-press');
    if (readAloud) read();
  }, []);

  return (
    <View style={styles.card} testID="encounter-card">
      <View style={styles.head}>
        <Portrait species={species} size={92} prismatic={creature.prismatic} element />
        <View style={styles.names}>
          <Words kind="title" lines={1} minimumFontScale={0.7}>
            {species.name}
          </Words>
          {isNew ? (
            <Tag icon="tab-album" label={t('encounter.card.newPage')} colour={colours.honey} />
          ) : (
            <Words kind="label">{t('encounter.card.again')}</Words>
          )}
          {duet ? <Tag icon="hand-in-hand" label={t('encounter.card.together')} /> : null}
        </View>
      </View>
      <Words kind="story" onPress={read}>
        {species.moment}
      </Words>
      <Card look="felt" colour={species.tint[0]} stitched={false} style={styles.talk}>
        <Icon name={talked ? 'heart' : knew ? 'gift' : 'talk'} size={40} />
        <Words kind="strong" style={styles.question} onPress={read}>
          {talked ? t('encounter.card.heard', { name: species.name }) : closing}
        </Words>
      </Card>
      {knew || talked ? null : (
        <Button
          label={t('encounter.card.talked')}
          icon="emote-hug"
          kind="secondary"
          feeling={null}
          onPress={() => {
            setTalked(true);
            onTalk();
          }}
          testID="encounter-talked"
        />
      )}
      {isNew ? <PageShine run={1} delay={500} round={20} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal },
  names: { flex: 1, gap: SPACE.tiny },
  talk: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, padding: SPACE.medium },
  question: { flex: 1 },
});
