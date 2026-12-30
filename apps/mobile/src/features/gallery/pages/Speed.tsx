/**
 * How fast this phone is, as lines for the sheet of apps/mobile/README.md: every scene for 20 seconds, 'speed/5' = for five. Only a release build
 * says the truth. Nothing is sent, and nothing is kept.
 */
import { useEffect, useRef, useState } from 'react';
import type { StageScene } from '../../../contracts/stage.ts';
import { nav, useAwake } from '../../../nav/index.ts';
import { OnStage } from '../../../stage/index.ts';
import { useGame } from '../../../state/index.ts';
import { Button, Words } from '../../../ui/index.ts';
import { runSpeed } from './speed-run.ts';

const SECONDS = 20;
type State = 'ready' | 'running' | 'done';

export function Speed({ first }: { first?: string | undefined }) {
  const seconds = Number(first) || SECONDS;
  const player = useGame((g) => g.player);
  const [state, setState] = useState<State>('ready');
  const [scene, setScene] = useState<StageScene | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const gone = useRef(false);
  useAwake();
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      globalThis.__game?.stop();
    };
  }, []);

  const measure = async (): Promise<void> => {
    setState('running');
    setLines([]);
    await runSpeed({
      seconds,
      keeper: { avatar: player.profile.avatar, equipped: player.wardrobe.equipped },
      show: setScene,
      // also for whoever reads the log of the phone with a cable
      say(line) {
        console.info(`[speed] ${line}`);
        if (!gone.current) setLines((before) => [...before, line]);
      },
      isOver: () => gone.current,
    }).catch((error: unknown) => setLines((before) => [...before, `It broke off: ${String(error)}`]));
    if (!gone.current) setState('done');
  };

  return (
    <OnStage
      testID="speed"
      scene={scene}
      title="Speed"
      icon="walk"
      onBack={nav.back}
      panel={
        // while it measures nothing lies above the picture that is not there in the game
        state === 'running' ? null : (
          <Words kind="label" selectable testID="speed-lines">
            {lines.length
              ? lines.join('\n')
              : `${seconds} seconds for each scene, then three maps. Keep the page open and do not touch the picture.`}
          </Words>
        )
      }
      footer={
        <Button
          label={state === 'running' ? `Measuring … ${lines.length}` : state === 'done' ? 'Once more' : 'Measure'}
          icon="sign-again"
          size="big"
          wide
          disabled={state === 'running'}
          onPress={() => void measure()}
          testID="speed-start"
        />
      }
    />
  );
}
