import type { RealmDef, RealmId } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { nav, useMusic } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  DURATION,
  feel,
  READING_WIDTH,
  realmColours,
  SPACE,
  say,
  ThemeProvider,
  TOUCH_BIG,
  toast,
  useCoversStage,
  useRoom,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { useNotesBelow } from '../../ui/shell/toasts.ts';
import { GlobeShelf, shelfHeight } from './GlobeShelf.tsx';
import { bigStep } from './next-step.ts';
import { Path } from './Path.tsx';
import { StepButton } from './StepButton.tsx';
import { travelTo } from './travel.ts';

/** On lower phones the globes are smaller, so that two stops of the way can be seen. */
const LOW = 640;
/** Distance of the sign with the name from the shelf: it hangs on two threads. */
const THREAD = 12;
const SIGN = 40;

/** The journey: on top a shelf with all globes, below it the way through the one that is looked at, and one big step. */
export function SagaScreen({ params }: { params: Screens['saga'] }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = useRoom();
  const content = useGame((g) => g.content);
  const active = useGame((g) => g.player.realm);
  const [looked, setLooked] = useState(() => {
    const wish = params?.realm;
    return wish && useGame.getState().player.realms[wish]?.unlocked ? wish : active;
  });
  const realm = content.realmById.get(looked) ?? content.realms[0]!;
  const theme = useMemo(() => realmColours(realm.theme), [realm]);
  useCoversStage();
  useMusic(realm.theme.music as MusicId);

  const globe = height < LOW ? 66 : 84;
  const shelf = room.top + shelfHeight(globe);
  const sign = shelf + THREAD + SIGN;
  useNotesBelow(sign);
  const covers = useMemo(
    () => ({ top: insets.top + sign, bottom: room.bottom + TOUCH_BIG + 2 * SPACE.normal }),
    [insets.top, sign, room.bottom],
  );
  const answer = useAsleep();
  const look = (one: RealmDef): void => {
    if (useGame.getState().player.realms[one.id]?.unlocked) setLooked(one.id);
    else answer(one);
  };

  return (
    <ThemeProvider realm={theme}>
      <View style={[styles.screen, { backgroundColor: realm.theme.sky[0] }]} testID="saga">
        <Animated.View key={realm.id} entering={FadeIn.duration(DURATION.normal)} style={StyleSheet.absoluteFill}>
          <Path realm={realm} covers={covers} />
        </Animated.View>
        <View style={[styles.sign, { top: insets.top + shelf - 4 }]} pointerEvents="none">
          <View style={styles.threads}>
            <View style={styles.thread} />
            <View style={styles.thread} />
          </View>
          <Card round={14} style={styles.board}>
            <Words ref={room.heading} kind="heading" align="center" lines={1}>
              {realm.name}
            </Words>
          </Card>
        </View>
        <View style={[styles.cabinet, { paddingTop: insets.top + room.top }]}>
          <View style={styles.planks} pointerEvents="none">
            {[0, 1, 2].map((plank) => (
              <View key={plank} style={styles.plank} />
            ))}
          </View>
          <GlobeShelf size={globe} looked={realm.id} onLook={look} />
        </View>
        <View style={[styles.footer, { bottom: room.bottom + SPACE.normal }]} pointerEvents="box-none">
          <BigStep looked={realm.id} onTravelled={setLooked} />
        </View>
      </View>
    </ThemeProvider>
  );
}

/** A globe that still sleeps says when it wakes up. The page stays where it was. */
function useAsleep(): (realm: RealmDef) => void {
  const t = useText();
  const { readAloud, language } = useTheme();
  return (realm) => {
    const { realmById } = useGame.getState().content;
    const before = realm.unlockAfter && realmById.get(realm.unlockAfter)?.name;
    const text = before
      ? t('saga.asleep.text', { globe: realm.name, before })
      : t('saga.asleep.alone', { globe: realm.name });
    feel.softNo();
    toast({ text, icon: 'moon', key: 'asleep' });
    if (readAloud) say({ text, language });
  };
}

function BigStep({ looked, onTravelled }: { looked: RealmId; onTravelled: (realm: RealmId) => void }) {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const step = useMemo(() => bigStep(player, content, looked), [player, content, looked]);
  switch (step.to) {
    case 'stage':
      return (
        <StepButton
          icon={`stage-${step.stage.kind}`}
          over={t('saga.step.onward')}
          name={step.stage.title}
          label={t('saga.step.onwardTo', { stage: step.stage.title })}
          onPress={() => nav.push('stage', { id: step.stage.id })}
          testID="big-step"
        />
      );
    case 'story':
      return (
        <Button
          label={t(step.story.beats === 'intro' ? 'saga.step.story' : 'story.after')}
          icon="story"
          size="big"
          wide
          onPress={() => nav.push('story', step.story)}
          testID="big-step"
        />
      );
    case 'globe':
      return (
        <Button
          label={t('saga.step.travel', { globe: step.realm.name })}
          icon="globe"
          size="big"
          wide
          onPress={() => {
            if (travelTo(step.realm.id, t)) onTravelled(step.realm.id);
          }}
          testID="big-step"
        />
      );
    case 'walk':
      return (
        <Button
          label={t('common.button.letsGo')}
          icon="walk"
          size="big"
          wide
          onPress={() => nav.reset('globe')}
          testID="big-step"
        />
      );
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  cabinet: {
    backgroundColor: colours.wood,
    backgroundImage: `linear-gradient(180deg, ${colours.woodLight}, ${colours.wood} 70%, #c5854a)`,
    boxShadow: '0px 5px 14px rgba(60,32,14,0.4)',
  },
  planks: { ...StyleSheet.absoluteFill, justifyContent: 'space-evenly' },
  plank: { height: 2, backgroundColor: 'rgba(122,72,34,0.22)' },
  sign: { position: 'absolute', left: SPACE.large, right: SPACE.large, alignItems: 'center' },
  threads: { width: 96, height: THREAD + 8, flexDirection: 'row', justifyContent: 'space-between' },
  thread: { width: 3, borderRadius: 2, backgroundColor: '#8f5730' },
  board: { marginTop: -4, paddingVertical: 4, paddingHorizontal: SPACE.large, maxWidth: '100%' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    width: '100%',
    maxWidth: READING_WIDTH,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    paddingHorizontal: SPACE.normal,
  },
});
