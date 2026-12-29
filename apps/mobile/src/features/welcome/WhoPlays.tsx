import type { AgeBand, AvatarLook } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { OnStage } from '../../stage/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import { Button, Card, Drawn, keeperDrawing, READING_WIDTH, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { DrawnLantern, lanternSize } from './DrawnLantern.tsx';
import { readAloudFor } from './keeper.ts';
import { Talk } from './Talk.tsx';

interface Player {
  band: AgeBand;
  /** Points. They grow like the marks on a door frame, so nobody has to read the ages. */
  tall: number;
  colour: string;
  look: AvatarLook;
}
/** Four of the many who may play. Nobody has to look like them, the keeper is made in the next beat. */
const PLAYERS: readonly Player[] = [
  {
    band: 'little',
    tall: 56,
    colour: '#ffc93d',
    look: { body: 'small', skin: 's6', hair: 'puffs', hairColor: 'black', aid: 'none', color: '#f58fb0' },
  },
  {
    band: 'kid',
    tall: 68,
    colour: '#62b54d',
    look: { body: 'medium', skin: 's1', hair: 'curly', hairColor: 'ginger', aid: 'glasses', color: '#3f86d8' },
  },
  {
    band: 'tween',
    tall: 80,
    colour: '#3f86d8',
    look: { body: 'medium', skin: 's4', hair: 'long', hairColor: 'black', aid: 'none', color: '#27aca0' },
  },
  {
    band: 'adult',
    tall: 92,
    colour: '#9168d0',
    look: { body: 'tall', skin: 's2', hair: 'waves', hairColor: 'grey', aid: 'none', color: '#f2784b' },
  },
];
const TALLEST = 92;
const COLUMNS = 2;
/** From this height on there is room for larger ones. */
const TABLET = 1_000;

/** Beat 2. Whoever plays is found by size, not by a birthday. */
export function WhoPlays({ onChosen }: { onChosen(): void }) {
  const t = useText();
  const { calm } = useTheme();
  const { width, height } = useWindowDimensions();
  // somebody came back to correct it
  const chosen = useGame((g) => (g.phase === 'playing' ? g.player.profile.ageBand : null));
  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2;
  const wide = Math.floor((room - SPACE.small * (COLUMNS - 1)) / COLUMNS);
  const scale = height >= TABLET ? 1.5 : 1;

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
        <>
          <View style={styles.players}>
            {PLAYERS.map(({ band, tall, colour, look }, i) => (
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
                  colour={colour}
                  label={t(`common.ageBand.${band}`)}
                  selected={chosen === band}
                  onPress={() => choose(band)}
                  style={styles.player}
                  testID={`age-${band}`}
                >
                  <View style={[styles.stands, { height: TALLEST * scale }]}>
                    <Drawn drawing={keeperDrawing(look)} size={tall * scale} />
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
        </>
      }
      instead={<DrawnLantern size={lanternSize(width, height) * 0.76} />}
    />
  );
}

const styles = StyleSheet.create({
  players: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small },
  player: { alignItems: 'center', gap: SPACE.tiny, paddingVertical: SPACE.medium, paddingHorizontal: SPACE.small },
  stands: { justifyContent: 'flex-end' },
  age: { fontSize: 17, lineHeight: 22, marginHorizontal: -SPACE.tiny },
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
});
