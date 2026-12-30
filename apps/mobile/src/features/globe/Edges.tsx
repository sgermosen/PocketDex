/** The lower edge of the globe before the walk and after it. */
import type { GameErrorCode } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { askOnce, nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, ECLIPSE_SIGN, SPACE, Speaker, useText } from '../../ui/index.ts';
import { useShort } from './short.ts';

/** null = the family may set out now. Asked again with every change of the player and every time this comes into view. */
export const useWhyNot = (): GameErrorCode | null =>
  useGame(({ wouldRefuse }) => wouldRefuse({ type: 'outing.start', together: true }));

/** The moon covers the sun: no walk begins, and one that was on its way goes home. */
export const useEclipse = (): boolean =>
  useGame(
    ({ wouldRefuse }) =>
      wouldRefuse({ type: 'outing.start', together: true }) === 'eclipse' ||
      wouldRefuse({ type: 'outing.extend' }) === 'eclipse',
  );

/**
 * Everybody sleeps under the glass. One button, or a good night when there is no walk any more today. `first`: something that is good to know
 * before a walk, in the place where Wick would speak, because on a small phone there is no room for both. `tight`: large letters on a low screen.
 */
export function Asleep({ first, tight }: { first?: React.ReactNode; tight: boolean }) {
  const t = useText();
  const no = useWhyNot();
  return (
    <>
      {no === null && first ? (
        first
      ) : (
        <Speaker
          who="wick"
          face="calm"
          text={
            no === null ? t('home.asleep.hello') : no === 'sleepy' ? t('home.asleep.fullDay') : t(`common.error.${no}`)
          }
          {...(no === 'eclipse' ? eclipseLook(tight) : {})}
        />
      )}
      {no === null ? (
        <Button
          label={t('home.asleep.go')}
          icon="thumbs"
          size="big"
          wide
          onPress={() => nav.push('handshake')}
          testID="start-walk"
        />
      ) : nav.has('garden') && !(tight && no === 'eclipse') ? (
        // what an eye needs is read to its end first, and the garden stands on the shelf as well
        <Button
          label={t('home.asleep.garden')}
          icon="tab-garden"
          size="big"
          wide
          onPress={() => nav.reset('garden')}
          testID="to-garden"
        />
      ) : null}
    </>
  );
}

/** The daylight is used up, or the moon covers the sun. Home is the big button; a grown-up may give fifteen minutes more, once. */
export function Sunset({ extended, tight }: { extended: boolean; tight: boolean }) {
  const t = useText();
  const [refused, setRefused] = useState<GameErrorCode | null>(null);
  // asked and not remembered: whoever opens the app again in the middle of it hears the same
  const covered = useEclipse();
  const no = covered ? 'eclipse' : refused === 'eclipse' ? null : refused;
  // in the quiet hours and after a full day the rules refuse it: then nobody fetches a grown-up for it
  const canBeLonger = useGame(({ wouldRefuse }) => wouldRefuse({ type: 'outing.extend' }) === null);
  const short = useShort();
  const more = async (): Promise<void> => {
    if (!(await askOnce())) return;
    const longer = useGame.getState().run({ type: 'outing.extend' });
    if (!longer.ok) setRefused(longer.error);
  };
  return (
    <>
      <Speaker
        who="wick"
        face={no === 'eclipse' ? 'calm' : 'happy'}
        text={no ? t(`common.error.${no}`) : t('home.sunset.home')}
        {...(no === 'eclipse' ? eclipseLook(tight) : {})}
      />
      <Button
        label={t('home.walk.campfire')}
        icon="campfire"
        size="big"
        wide
        lines={tight || short ? 1 : 2}
        onPress={() => nav.push('campfire')}
        testID="sunset-campfire"
      />
      {extended || no || !canBeLonger ? null : (
        <Button label={t('home.sunset.more')} icon="parents" kind="secondary" onPress={more} testID="more-daylight" />
      )}
    </>
  );
}

/** Every point of height that the pictures give away is one for the words. */
const eclipseLook = (tight: boolean) => ({
  title: tight ? <View style={styles.sign}>{ECLIPSE_SIGN}</View> : ECLIPSE_SIGN,
  ...(tight ? { size: 44 } : {}),
});

const styles = StyleSheet.create({
  // glasses are wide and not high
  sign: { marginVertical: -SPACE.normal },
});
