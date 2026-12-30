/** The lower edge of the globe before the walk and after it. */
import type { GameErrorCode } from '@game/core';
import { useState } from 'react';
import { askOnce, nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Icon, Speaker, useText } from '../../ui/index.ts';

/** Beside whoever says that the moon covers the sun. Those who cannot read yet see what they need for their eyes. */
export const ECLIPSE_SIGN = <Icon name="eclipse-glasses" size={72} />;

/** null = the family may set out now. Asked again with every change of the player and every time this comes into view. */
export const useWhyNot = (): GameErrorCode | null =>
  useGame(({ wouldRefuse }) => wouldRefuse({ type: 'outing.start', together: true }));

/**
 * Everybody sleeps under the glass. One button, or a good night when there is no walk any more today. `first`: something that is good to know
 * before a walk, in the place where Wick would speak, because on a small phone there is no room for both.
 */
export function Asleep({ first }: { first?: React.ReactNode }) {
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
          {...(no === 'eclipse' ? { title: ECLIPSE_SIGN } : {})}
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
      ) : nav.has('garden') ? (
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
export function Sunset({ extended }: { extended: boolean }) {
  const t = useText();
  const [refused, setRefused] = useState<GameErrorCode | null>(null);
  // asked and not remembered: whoever opens the app again in the middle of it hears the same
  const covered = useGame(({ wouldRefuse }) => wouldRefuse({ type: 'outing.extend' }) === 'eclipse');
  const no = covered ? 'eclipse' : refused;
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
        {...(no === 'eclipse' ? { title: ECLIPSE_SIGN } : {})}
      />
      <Button
        label={t('home.walk.campfire')}
        icon="campfire"
        size="big"
        wide
        onPress={() => nav.push('campfire')}
        testID="sunset-campfire"
      />
      {extended || no ? null : (
        <Button label={t('home.sunset.more')} icon="parents" kind="secondary" onPress={more} testID="more-daylight" />
      )}
    </>
  );
}
