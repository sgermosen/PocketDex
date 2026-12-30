/** From the last touch to the first screen. The page may be gone before the server has answered: what is left to say stands above everything. */
import { ONBOARDED_FLAG } from '@game/core';
import { createTranslator } from '@game/i18n';
import { useState } from 'react';
import { NetError } from '../../contracts/services.ts';
import { playFx } from '../../fx/index.ts';
import { nav } from '../../nav/index.ts';
import { useDevice, useGame, useSession } from '../../state/index.ts';
import { KeeperMedallion, tell } from '../../ui/index.ts';
import type { Face } from './pairing.ts';
import { faceOf, sameFace, seated } from './pairing.ts';

export type Joining =
  | { at: 'still' }
  | { at: 'busy' }
  | { at: 'problem'; error: unknown }
  /** Somebody has played here before and looks different from the player at the table. */
  | { at: 'faces'; mine: Face; theirs: Face };

/** The server does not know this code, and never will again: the next step is another one. */
export const isRefused = (now: Joining): boolean =>
  now.at === 'problem' && now.error instanceof NetError && now.error.code === 'code';

export interface Joiner {
  now: Joining;
  join(code: string): Promise<void>;
  /** Who it is from now on. */
  choose(face: Face): Promise<void>;
  /** Another code is looked for: what was wrong with the last one does not matter any more. */
  forget(): void;
}

export function useJoining(): Joiner {
  const [now, setNow] = useState<Joining>({ at: 'still' });
  return {
    now,
    forget: () => setNow({ at: 'still' }),
    async join(code) {
      setNow({ at: 'busy' });
      // afterwards the player on this phone is somebody else
      const mine = faceOf(useGame.getState());
      try {
        await useSession.getState().pair(code);
      } catch (error) {
        setNow({ at: 'problem', error });
        return;
      }
      const { profile, guest } = useGame.getState().player;
      // nobody of this age can read
      if (profile.ageBand === 'little') useDevice.getState().change({ readAloud: true });
      const theirs: Face = { nickname: profile.nickname, avatar: profile.avatar };
      // a guest is still here when the connection broke in between: then the player of the table comes later, by itself
      const asks = mine && !guest && useSession.getState().problem !== 'importRefused' && !sameFace(mine, theirs);
      if (!asks) return sitDown();
      // until somebody has answered: the app may be closed on this page, and no dice ever finds a lost name again
      become(mine);
      setNow({ at: 'faces', mine, theirs });
    },
    async choose(face) {
      become(face);
      await sitDown();
    },
  };
}

function become({ nickname, avatar }: Face): void {
  useGame.getState().run({ type: 'profile.update', patch: { nickname, avatar } });
}

/** The rooms of the grown-ups close, the phone goes back to the child, and the game says hello. */
async function sitDown(): Promise<void> {
  const t = createTranslator(useDevice.getState().locale);
  const session = useSession.getState();
  const { player } = useGame.getState();
  const me = seated(player, session);
  useDevice.getState().closeParentArea();
  nav.reset(player.flags[ONBOARDED_FLAG] ? 'globe' : 'welcome');
  playFx('confetti');
  const name = t.nickname(me.nickname);
  await tell({
    picture: <KeeperMedallion avatar={me.avatar} size={132} label="" />,
    title: t('pairing.join.hello', { name }),
    text: t(session.problem === 'importRefused' ? 'pairing.join.helloAgain' : 'pairing.join.helloText'),
    yes: { label: t('common.button.letsGo'), icon: 'lantern' },
  });
}
