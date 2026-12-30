import { useState } from 'react';
import { useLeaveGuard } from '../../nav/index.ts';
import { ask, useText } from '../../ui/index.ts';

/** "Stop cheering?" Nothing is sent: whoever stops has not lost, and can begin anew. Answers true while the question is open. */
export function useAsking(running: boolean): boolean {
  const t = useText();
  const [asking, setAsking] = useState(false);
  useLeaveGuard(
    running
      ? async () => {
          setAsking(true);
          const yes = await ask({
            title: t('match.leave.ask'),
            text: t('match.leave.text'),
            icon: 'stage-match',
            yes: { label: t('match.leave.yes'), icon: 'moon' },
            no: { label: t('match.leave.no'), icon: 'emote-cheer' },
          });
          if (!yes) setAsking(false);
          return yes;
        }
      : null,
  );
  return asking;
}
