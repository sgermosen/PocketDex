import { useCallback, useEffect, useRef, useState } from 'react';
import { nav, useInFront, useLeaveGuard } from '../../nav/index.ts';
import type { RealRoom } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { ask, useText } from '../../ui/index.ts';

/**
 * "Shall it wait here for you?" Nobody has to finish, and whoever goes away loses nothing. `asking` is true while the question is open.
 * When everything is over already, the screen closes without a word. "Back" closes the camera first; `away` is for buttons that name the
 * way out, and they mean the whole screen.
 */
export function useLater(
  canWait: boolean,
  over: boolean,
  camera: Pick<RealRoom, 'open' | 'leave'>,
): { asking: boolean; away(): void } {
  const t = useText();
  const inFront = useInFront();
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
  const named = useRef(false);
  const guard = (): boolean | Promise<boolean> => {
    if (camera.open && !named.current) {
      camera.leave();
      return false;
    }
    return canWait ? later() : true;
  };
  useLeaveGuard((canWait || camera.open) && !over ? guard : null);
  const away = useCallback((): void => {
    named.current = true;
    nav.back();
    named.current = false;
  }, []);
  useEffect(() => {
    if (over && inFront && !asking) nav.back();
  }, [over, inFront, asking]);
  return { asking, away };
}
