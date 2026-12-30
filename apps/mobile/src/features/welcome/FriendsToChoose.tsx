import type { SpeciesId } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { OnStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, CoachMark, READING_WIDTH, SPACE, TOUCH_BIG, useText, useTheme } from '../../ui/index.ts';
import { Cushion } from './Cushion.tsx';
import { DrawnLantern, lanternSize } from './DrawnLantern.tsx';
import { Stands } from './Stands.tsx';
import { Talk } from './Talk.tsx';

const CUSHIONS = ['#ffb02e', '#e4574c', '#5fb7e8'] as const;
/** Long enough to see who it is, short enough that the Mist stays a secret. */
const PEEK_MS = 1_200;
const HELP_AFTER_MS = 5_000;
/** Points. */
const INWARDS = 16;

export interface FriendsToChooseProps {
  /** Was touched last. */
  friend: SpeciesId | null;
  onTouch(friend: SpeciesId): void;
  onDone(): void;
  onFoot(points: number): void;
}

/** Beat 5. Three sit in the Mist on Nana's table. A touch only says hello, the big button decides. */
export function FriendsToChoose({ friend, onTouch, onDone, onFoot }: FriendsToChooseProps) {
  const t = useText();
  const { calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const content = useGame((g) => g.content);
  const [peeks, setPeeks] = useState<SpeciesId | null>(null);
  const [known, setKnown] = useState<readonly SpeciesId[]>(friend ? [friend] : []);
  const [help, setHelp] = useState(false);
  const chosen = friend ? content.speciesById.get(friend) : undefined;
  const lantern = lanternSize(width, height) * 0.7;

  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2;
  const each = Math.floor((room - SPACE.small * (content.starters.length - 1)) / content.starters.length);

  const touch = (id: SpeciesId): void => {
    services.audio.play('peek-out');
    services.haptics.play('soft');
    setPeeks(id);
    setKnown((now) => (now.includes(id) ? now : [...now, id]));
    onTouch(id);
  };
  useEffect(() => {
    if (!peeks) return;
    const timer = setTimeout(() => {
      services.audio.play('peek-hide');
      setPeeks(null);
    }, PEEK_MS);
    return () => clearTimeout(timer);
  }, [peeks]);
  useEffect(() => {
    if (friend) return setHelp(false);
    const timer = setTimeout(() => setHelp(true), HELP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [friend]);

  return (
    <OnStage
      scene={{ kind: 'title', lit: true }}
      under={
        chosen ? (
          <Talk who="nana" face="happy" text={chosen.moment} />
        ) : (
          <Talk face="happy" text={t('onboarding.friends.ask')} />
        )
      }
      footer={
        <>
          <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.friends.ask')}>
            {content.starters.map((id, i) => {
              const species = content.speciesById.get(id);
              return species ? (
                <Cushion
                  key={id}
                  species={species}
                  turn={i}
                  width={each}
                  inwards={((content.starters.length - 1) / 2 - i) * INWARDS}
                  colour={CUSHIONS[i % CUSHIONS.length]!}
                  peeks={peeks === id}
                  known={known.includes(id)}
                  held={friend === id}
                  onTouch={() => touch(id)}
                />
              ) : null;
            })}
            {help ? <CoachMark gesture={{ kind: 'tap' }} at={{ x: room / 2, y: each / 2 }} /> : null}
          </View>
          <View style={styles.next}>
            {chosen ? (
              <Animated.View entering={calm ? FadeIn.duration(200) : FadeInDown.duration(320)}>
                <Button
                  label={t('onboarding.friends.come')}
                  icon="hand-in-hand"
                  size="big"
                  wide
                  feeling="page"
                  onPress={onDone}
                  testID="friends-come"
                />
              </Animated.View>
            ) : null}
          </View>
        </>
      }
      instead={<DrawnLantern size={lantern} />}
    >
      <Stands size={lantern} onFoot={onFoot} />
    </OnStage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
  // the friends stay where they are when the button comes
  next: { minHeight: TOUCH_BIG },
});
