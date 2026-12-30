/** The lower edge of the globe before the walk and after it. */
import type { GameErrorCode } from '@game/core';
import { useState } from 'react';
import { askOnce, nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Speaker, useText } from '../../ui/index.ts';

/** null = the family may set out now. Asked again with every change of the player and every time this comes into view. */
export const useWhyNot = (): GameErrorCode | null =>
  useGame(({ wouldRefuse }) => wouldRefuse({ type: 'outing.start', together: true }));

/** Everybody sleeps under the glass. One button, or a good night when there is no walk any more today. */
export function Asleep() {
  const t = useText();
  const no = useWhyNot();
  return (
    <>
      <Speaker
        who="wick"
        face="calm"
        text={
          no === null ? t('home.asleep.hello') : no === 'sleepy' ? t('home.asleep.fullDay') : t(`common.error.${no}`)
        }
      />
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

/** The daylight is used up. Home is the big button; a grown-up may give fifteen minutes more, once. */
export function Sunset({ extended }: { extended: boolean }) {
  const t = useText();
  const [refused, setRefused] = useState<GameErrorCode | null>(null);
  const more = async (): Promise<void> => {
    if (!(await askOnce())) return;
    const longer = useGame.getState().run({ type: 'outing.extend' });
    if (!longer.ok) setRefused(longer.error);
  };
  return (
    <>
      <Speaker who="wick" face="happy" text={refused ? t(`common.error.${refused}`) : t('home.sunset.home')} />
      <Button
        label={t('home.walk.campfire')}
        icon="campfire"
        size="big"
        wide
        onPress={() => nav.push('campfire')}
        testID="sunset-campfire"
      />
      {extended || refused ? null : (
        <Button label={t('home.sunset.more')} icon="parents" kind="secondary" onPress={more} testID="more-daylight" />
      )}
    </>
  );
}
