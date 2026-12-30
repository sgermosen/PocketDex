import type { ItemId } from '@game/core';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import {
  alpha,
  colours,
  FirstMoments,
  Icon,
  IconButton,
  iconOr,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';

export interface TreatsProps {
  chosen: ItemId | null;
  /** The charm is in the hand already. */
  closed: boolean;
  /** Most points of the tray. null = a row of its own, and there it has a question as well. */
  room: number | null;
  onTreat(id: ItemId): void;
}

/** What is in the bag and tastes good. Nobody has to give anything, and a second touch puts it back. */
export function Treats({ chosen, closed, room, onTreat }: TreatsProps) {
  const t = useText();
  const { calm } = useTheme();
  const { fontScale } = useWindowDimensions();
  const bag = useGame((g) => g.player.bag);
  const content = useGame((g) => g.content);
  const treats = content.items.filter(({ id, kind }) => kind === 'treat' && (bag[id] ?? 0) > 0);
  if (treats.length === 0) return null;
  return (
    <View style={[styles.tray, room !== null && { maxWidth: room }]} testID="encounter-treats">
      {room === null ? (
        <Words kind="label" style={[styles.question, { maxWidth: QUESTION * Math.min(fontScale, 1.5) }]}>
          {t('encounter.soothe.treats')}
        </Words>
      ) : null}
      <View style={styles.window}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.list}
          contentContainerStyle={styles.row}
        >
          {treats.map(({ id, icon, plural }) => (
            <View key={id}>
              <IconButton
                icon={iconOr(icon, 'gift')}
                label={t('encounter.soothe.treat', { name: plural, count: bag[id] ?? 0 })}
                size={56}
                held={chosen === id}
                disabled={closed && chosen !== id}
                {...(chosen === id ? {} : { badge: bag[id] ?? 0 })}
                onPress={() => onTreat(id)}
                testID={`treat-${id}`}
              />
              {chosen === id ? (
                <Animated.View
                  style={styles.given}
                  pointerEvents="none"
                  entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(12).stiffness(320)}
                >
                  <Icon name="sign-check" size={18} color={colours.cream} />
                </Animated.View>
              ) : null}
            </View>
          ))}
        </ScrollView>
        <View style={[styles.edge, styles.start]} />
        <View style={[styles.edge, styles.end]} />
      </View>
      {/* a quick finger touches twice, and has not changed its mind */}
      <FirstMoments key={chosen} />
    </View>
  );
}

/** Two short lines beside the treats. */
const QUESTION = 80;
const CLEAR = alpha(colours.paperLight, 0);

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colours.paperLight,
  },
  question: { marginLeft: SPACE.normal },
  window: { flexShrink: 1 },
  // on a phone it would grow as high as the whole table
  list: { flexGrow: 0 },
  // a full bag runs out softly on both sides
  edge: { position: 'absolute', top: 0, bottom: 0, width: SPACE.medium, pointerEvents: 'none' },
  start: { left: 0, backgroundImage: `linear-gradient(to left, ${CLEAR}, ${colours.paperLight})` },
  end: { right: 0, backgroundImage: `linear-gradient(to right, ${CLEAR}, ${colours.paperLight})` },
  row: { gap: SPACE.medium, paddingHorizontal: SPACE.medium, paddingTop: SPACE.small, paddingBottom: 6 },
  given: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colours.paperLight,
    backgroundColor: colours.good,
  },
});
