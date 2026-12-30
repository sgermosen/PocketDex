import type { AvatarLook, Creature } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useWayBack } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  EmptyState,
  feel,
  glide,
  Icon,
  KeeperMedallion,
  LongList,
  Note,
  Page,
  Portrait,
  READING_WIDTH,
  SHADOW,
  SPACE,
  say,
  toSay,
  useSaid,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { useFacts } from './Somebody.tsx';
import { offers } from './trades.ts';

export interface ChooseFriendProps {
  /** Whoever sees it afterwards, as people read the name. */
  name: string;
  face: AvatarLook;
  /** Those of mine that lie on another table. */
  away: ReadonlySet<string>;
  /** Lays it on the table. The answer is why that was not possible. */
  onShow(uid: string): Promise<string | null>;
  onBack(): void;
}

const GAP = 8;

/** Who may move to somebody else? Whoever is loved most is not among them, so no touch can give away the wrong one. */
export function ChooseFriend({ name, face, away, onShow, onBack }: ChooseFriendProps) {
  const t = useText();
  const { width, fontScale } = useWindowDimensions();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const free = useMemo(() => offers(player, content, away), [player, content, away]);
  const [uid, setUid] = useState<string | null>(null);
  const chosen = free.some((one) => one.uid === uid) ? uid : null;
  const [showing, setShowing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useWayBack(onBack);
  // when everybody stays at home, that page says it
  useSaid(free.length ? t('trade.choose') : null);
  useSaid(note);

  async function show(): Promise<void> {
    if (!chosen || showing) return;
    setShowing(true);
    setNote(null);
    const problem = await onShow(chosen);
    // without a problem this page has gone
    if (problem === null) return;
    feel.softNo();
    setNote(problem);
    setShowing(false);
  }

  const column = Math.min(READING_WIDTH, width - 2 * SPACE.normal);
  const across = fontScale > 1.3 ? 2 : column > 500 ? 4 : 3;
  const place = Math.floor((column - (across - 1) * GAP) / across);
  const frame = { title: t('trade.choose'), icon: 'trade', ground: 'paper', onBack, testID: 'choose-friend' } as const;
  if (!free.length)
    return (
      <Page {...frame}>
        <EmptyState large icon="heart" title={t('trade.nobodyFree')} text={t('trade.stay')} />
      </Page>
    );
  return (
    <Page
      {...frame}
      scroll={false}
      footer={
        <>
          {note ? <Note text={note} icon="trade" /> : null}
          <Button
            label={width / fontScale < 390 ? t('trade.showIt') : t('trade.show', { name })}
            said={t('trade.show', { name })}
            picture={<KeeperMedallion avatar={face} size={48} label="" />}
            size="big"
            wide
            busy={showing}
            disabled={!chosen}
            onPress={() => void show()}
            testID="show"
          />
        </>
      }
    >
      <LongList
        data={free}
        numColumns={across}
        keyExtractor={(one) => one.uid}
        renderItem={({ item }) => (
          <Choice creature={item} chosen={item.uid === chosen} width={place} onPress={() => setUid(item.uid)} />
        )}
        columnWrapperStyle={[styles.row, free.length < across && styles.few]}
        ListHeaderComponent={
          <View style={styles.stay}>
            <Icon name="heart" size={26} />
            <Words kind="label" color="soft" style={styles.words}>
              {t('trade.stay')}
            </Words>
          </View>
        }
      />
    </Page>
  );
}

interface ChoiceProps {
  creature: Creature;
  chosen: boolean;
  width: number;
  onPress(): void;
}
function Choice({ creature, chosen, width, onPress }: ChoiceProps) {
  const t = useText();
  const { accent, calm, readAloud, language } = useTheme();
  const species = useGame((g) => g.content.speciesById.get(creature.speciesId));
  const { said } = useFacts(creature);
  const up = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    up.value = glide(chosen ? 1 : 0, calm, 'pop');
  }, [chosen, calm, up]);
  const sticker = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * up.value }, { scale: 1 + 0.06 * up.value }],
  }));
  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, up.value * 2)),
    transform: [{ scale: Math.max(0, up.value) }],
  }));
  if (!species) return null;
  const size = Math.min(width - 14, 124);
  const name = creature.nickname ?? species.name;
  const level = t('common.word.level', { level: creature.level });
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={toSay(creature.nickname, said)}
      aria-checked={chosen}
      onPress={() => {
        feel.tap();
        if (readAloud) say({ text: name, language });
        onPress();
      }}
      style={[styles.choice, { width }]}
      testID={`offer-${creature.uid}`}
    >
      <Animated.View style={sticker} aria-hidden>
        <Portrait species={species} size={size} prismatic={creature.prismatic} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.ring,
            { borderRadius: size / 2, borderColor: accent.face, boxShadow: `0px 0px 0px 2px ${accent.rim}` },
            mark,
          ]}
        />
        <Animated.View style={[styles.tick, { backgroundColor: accent.face, borderColor: accent.rim }, mark]}>
          <Icon name="sign-check" size={20} color={accent.on} />
        </Animated.View>
      </Animated.View>
      {/* every species is one long word: in two lines it would be torn apart */}
      <Words kind="label" align="center" lines={1} style={styles.name} aria-hidden>
        {name}
      </Words>
      <Words kind="label" color="soft" align="center" lines={1} aria-hidden>
        {level}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP },
  few: { justifyContent: 'center' },
  stay: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, paddingBottom: SPACE.small },
  words: { flexShrink: 1 },
  name: { alignSelf: 'stretch' },
  choice: { alignItems: 'center', gap: 2, paddingTop: SPACE.small },
  ring: { borderWidth: 6 },
  tick: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: SHADOW.low,
  },
});
