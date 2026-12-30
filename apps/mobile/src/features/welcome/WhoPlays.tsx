import type { AgeBand } from '@game/core';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import { OnStage } from '../../stage/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  Drawn,
  FIGURES,
  keeperDrawing,
  READING_WIDTH,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { DrawnLantern, lanternSize } from './DrawnLantern.tsx';
import { readAloudFor } from './keeper.ts';
import { Stands } from './Stands.tsx';
import { Talk } from './Talk.tsx';

/** Points. They grow like the marks on a door frame, so nobody has to read the ages. */
const PLAYERS: ReadonlyArray<{ band: AgeBand; tall: number }> = [
  { band: 'little', tall: 56 },
  { band: 'kid', tall: 68 },
  { band: 'tween', tall: 80 },
  { band: 'adult', tall: 92 },
];
const TALLEST = 92;
const COLUMNS = 2;
/** From this height on there is room for larger ones. */
const TABLET = 1_000;
/** What OnStage keeps free below a footer. */
const BELOW = SPACE.small + SPACE.normal;

/** Beat 2. Whoever plays is found by size, not by a birthday. */
export function WhoPlays({ onChosen, onFoot }: { onChosen(): void; onFoot(points: number): void }) {
  const t = useText();
  const { calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // somebody came back to correct it
  const chosen = useGame((g) => (g.phase === 'playing' ? g.player.profile.ageBand : null));
  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2;
  const wide = Math.floor((room - SPACE.small * (COLUMNS - 1)) / COLUMNS);
  const scale = height >= TABLET ? 1.5 : 1;
  const lantern = lanternSize(width, height) * 0.76;

  const choose = (ageBand: AgeBand): void => {
    const { phase, startGuest, run } = useGame.getState();
    // a second startGuest() would throw the first player away
    if (phase === 'playing') run({ type: 'profile.update', patch: { ageBand } });
    else startGuest({ ageBand });
    const readAloud = readAloudFor(chosen, ageBand);
    if (readAloud !== null) useDevice.getState().change({ readAloud });
    onChosen();
  };

  return (
    <OnStage
      scene={{ kind: 'title', lit: true }}
      under={<Talk text={t('onboarding.who.ask')} face="happy" />}
      footer={
        // letters of any size: what finds no room can be pulled up
        <ScrollView
          style={[styles.window, { marginBottom: -(insets.bottom + BELOW) }]}
          contentContainerStyle={[styles.pulled, { paddingBottom: insets.bottom + BELOW }]}
          alwaysBounceVertical={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.players}>
            {PLAYERS.map(({ band, tall }, i) => (
              <Animated.View
                key={band}
                entering={
                  calm
                    ? FadeIn.duration(200)
                    : ZoomIn.delay(120 + i * 90)
                        .springify()
                        .damping(14)
                        .stiffness(240)
                }
                style={{ width: wide }}
              >
                <Card
                  look="felt"
                  colour={FIGURES[band].colour}
                  label={t(`common.ageBand.${band}`)}
                  selected={chosen === band}
                  onPress={() => choose(band)}
                  style={styles.player}
                  testID={`age-${band}`}
                >
                  <View style={[styles.stands, { height: TALLEST * scale }]}>
                    <Drawn drawing={keeperDrawing(FIGURES[band].look)} size={tall * scale} />
                  </View>
                  <Words kind="button" align="center" lines={2} style={styles.age}>
                    {t(`common.ageBand.${band}`)}
                  </Words>
                </Card>
              </Animated.View>
            ))}
          </View>
          <View style={styles.others}>
            {nav.has('joinFamily') ? (
              <Button
                label={t('onboarding.who.already')}
                icon="tab-family"
                kind="secondary"
                onPress={() => nav.push('joinFamily')}
                testID="welcome-join"
              />
            ) : null}
            {nav.has('legal') ? (
              <Button
                label={t('onboarding.who.remember')}
                icon="safety"
                kind="secondary"
                onPress={() => nav.push('legal', { text: 'privacy-for-children' })}
                testID="welcome-privacy"
              />
            ) : null}
          </View>
        </ScrollView>
      }
      instead={<DrawnLantern size={lantern} />}
    >
      <Stands size={lantern} onFoot={onFoot} />
    </OnStage>
  );
}

const styles = StyleSheet.create({
  players: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small },
  // two in a row are equally high, also when only one of them needs a second line
  player: {
    flexGrow: 1,
    alignItems: 'center',
    gap: SPACE.tiny,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.small,
  },
  stands: { justifyContent: 'flex-end' },
  age: { fontSize: 17, lineHeight: 22, marginHorizontal: -SPACE.tiny },
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
  // it runs out at the edge of the glass, so everybody sees that there is more. Shadows and what pops up reach over the column
  window: { flexShrink: 1, marginHorizontal: -SPACE.normal, marginTop: -SPACE.small },
  pulled: { gap: SPACE.small, paddingHorizontal: SPACE.normal, paddingTop: SPACE.small },
});
