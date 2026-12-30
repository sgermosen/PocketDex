import type { RealmDef, RealmId } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Screens } from '../../contracts/nav.ts';
import { nav, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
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
  ThemeProvider,
  TOUCH_BIG,
  useCoversStage,
  useRoom,
  useText,
  Words,
} from '../../ui/index.ts';
import { useNotesBelow } from '../../ui/shell/toasts.ts';
import { AsleepNote } from './AsleepNote.tsx';
import { GlobeShelf, shelfHeight } from './GlobeShelf.tsx';
import { FrontHill } from './Landscape.tsx';
import { bigStep } from './next-step.ts';
import { useOneStep } from './one-touch.ts';
import { Path } from './Path.tsx';
import { StepButton } from './StepButton.tsx';
import { travelTo } from './travel.ts';

/** On lower phones the globes are smaller, so that two stops of the way can be seen. */
const LOW = 640;
/** Distance of the sign with the name from the shelf: it hangs on two threads. */
const THREAD = 12;
const SIGN = 40;
/** The way begins a little behind the board of the shelf. */
const UNDER = 4;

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
  const sign = THREAD + SIGN;
  useNotesBelow(shelf + sign);
  // a big button with a long name has two lines on narrow phones
  const [button, setButton] = useState<number>(TOUCH_BIG);
  const front = room.bottom + SPACE.normal + button;
  const window = { top: insets.top + shelf - UNDER, height: height - insets.top - shelf + UNDER - front };
  usePictures(realm.id);
  // whoever touches a sleeping globe hears when it wakes up, and stays where they are
  const [asleep, setAsleep] = useState<{ realm: RealmDef; at: number } | null>(null);
  const quiet = useCallback(() => setAsleep(null), []);
  const look = (one: RealmDef): void => {
    const awake = !!useGame.getState().player.realms[one.id]?.unlocked;
    if (awake) setLooked(one.id);
    else feel.softNo();
    setAsleep((old) => (awake ? null : { realm: one, at: (old?.at ?? 0) + 1 }));
  };

  return (
    <ThemeProvider realm={theme}>
      <View style={[styles.screen, { backgroundColor: realm.theme.sky[0] }]} testID="saga">
        {/* in the order in which it is read; zIndex says what lies in front */}
        <View style={[styles.sign, { top: insets.top + shelf - 4 }]} pointerEvents="box-none">
          <View style={styles.hanging} pointerEvents="none">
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
          {asleep ? <AsleepNote key={asleep.realm.id} {...asleep} onGone={quiet} /> : null}
        </View>
        <View style={[styles.cabinet, { paddingTop: insets.top + room.top }]}>
          <View style={styles.planks} pointerEvents="none">
            {[0, 1, 2].map((plank) => (
              <View key={plank} style={styles.plank} />
            ))}
          </View>
          <GlobeShelf size={globe} looked={realm.id} onLook={look} />
        </View>
        <Animated.View key={realm.id} entering={FadeIn.duration(DURATION.normal)} style={[styles.window, window]}>
          <Path realm={realm} height={window.height} sign={sign + UNDER} />
        </Animated.View>
        <FrontHill theme={realm.theme} height={front} />
        <View style={[styles.footer, { bottom: room.bottom + SPACE.normal }]} pointerEvents="box-none">
          <View onLayout={({ nativeEvent }) => setButton((old) => Math.ceil(nativeEvent.layout.height) || old)}>
            <BigStep
              looked={realm.id}
              onTravelled={(there) => {
                setLooked(there);
                quiet();
              }}
            />
          </View>
        </View>
      </View>
    </ThemeProvider>
  );
}

/** Guardians stand in their globes as soon as the pictures of these globes are on the phone. */
function usePictures(first: RealmId): void {
  const realms = useGame((g) => g.player.realms);
  useEffect(() => {
    const awake = Object.keys(realms).filter((id) => id !== first && realms[id]!.unlocked);
    for (const id of [first, ...awake])
      if (services.assets.pack(id).state === 'missing') services.assets.ensure(id).catch(() => undefined);
  }, [realms, first]);
}

function BigStep({ looked, onTravelled }: { looked: RealmId; onTravelled: (realm: RealmId) => void }) {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const step = useMemo(() => bigStep(player, content, looked), [player, content, looked]);
  const once = useOneStep('saga', `${step.to} ${looked}`);
  switch (step.to) {
    case 'stage':
      return (
        <StepButton
          icon={`stage-${step.stage.kind}`}
          over={t('saga.step.onward')}
          name={step.stage.title}
          label={t('saga.step.onwardTo', { stage: step.stage.title })}
          onPress={once(() => nav.push('stage', { id: step.stage.id }))}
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
          onPress={once(() => nav.push('story', step.story))}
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
          onPress={once(() => {
            if (travelTo(step.realm.id, t)) onTravelled(step.realm.id);
          })}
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
          onPress={once(() => nav.reset('globe'))}
          testID="big-step"
        />
      );
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  window: { position: 'absolute', left: 0, right: 0 },
  cabinet: {
    zIndex: 2,
    backgroundColor: colours.wood,
    backgroundImage: `linear-gradient(180deg, ${colours.woodLight}, ${colours.wood} 70%, #c5854a)`,
    boxShadow: '0px 5px 14px rgba(60,32,14,0.4)',
  },
  planks: { ...StyleSheet.absoluteFill, justifyContent: 'space-evenly' },
  plank: { height: 2, backgroundColor: 'rgba(122,72,34,0.22)' },
  sign: {
    position: 'absolute',
    left: SPACE.large,
    right: SPACE.large,
    zIndex: 1,
    alignItems: 'center',
    gap: SPACE.small,
  },
  hanging: { alignItems: 'center', maxWidth: '100%' },
  threads: { width: 96, height: THREAD + 8, flexDirection: 'row', justifyContent: 'space-between' },
  thread: { width: 3, borderRadius: 2, backgroundColor: '#8f5730' },
  board: { marginTop: -4, paddingVertical: 4, paddingHorizontal: SPACE.large, maxWidth: '100%' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    width: '100%',
    // as wide as the button of every other screen, also on a tablet
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    paddingHorizontal: SPACE.normal,
  },
});
