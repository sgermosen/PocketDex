import { useEffect, useState } from 'react';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { ask, useText } from '../../ui/index.ts';

/**
 * "Shall it wait here for you?" Nobody has to finish, and whoever goes away loses nothing. Answers true while the question is open.
 * When everything is over already, the screen closes without a word.
 */
export function useLater(canWait: boolean, over: boolean): boolean {
  const t = useText();
  const [asking, setAsking] = useState(false);
  const later = async (): Promise<boolean> => {
    setAsking(true);
    const yes = await ask({
      title: t('encounter.leave.ask'),
      icon: 'emote-wait',
      yes: { label: t('encounter.leave.yes'), icon: 'emote-hi' },
      no: { label: t('encounter.leave.no'), icon: 'stand-still' },
    });
    if (yes) useGame.getState().run({ type: 'purify.leave' });
    else setAsking(false);
    return yes;
  };
  useLeaveGuard(canWait && !over ? later : null);
  useEffect(() => {
    if (over) nav.back();
  }, [over]);
  return asking;
}
