import type { AvatarLook, Command } from '@game/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/index.ts';
import { feel, toast, useText } from '../../ui/index.ts';
import type { Dress, Worn } from './drawers.ts';
import { wear } from './drawers.ts';

/** A child drums on the plates: only the last one of these is sent. The figure has changed long before. */
const DRUM_MS = 150;

interface Ahead {
  dress: Dress;
  avatar: AvatarLook | null;
}
const NOTHING: Ahead = { dress: {}, avatar: null };

export interface Dressing {
  worn: Worn;
  avatar: AvatarLook;
  putOn(dress: Dress): void;
  become(avatar: AvatarLook): void;
}

/** What the keeper wears now, a breath ahead of the store. Every touch is kept, there is nothing to save. */
export function useDressing(): Dressing {
  const t = useText();
  const equipped = useGame((g) => g.player.wardrobe.equipped);
  const own = useGame((g) => g.player.profile.avatar);
  const [ahead, setAhead] = useState(NOTHING);
  const latest = useRef(NOTHING);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const keep = useCallback((): void => {
    clearTimeout(timer.current);
    const { dress, avatar } = latest.current;
    if (latest.current === NOTHING) return;
    const before = useGame.getState().player;
    const commands: Command[] = (Object.keys(dress) as Array<keyof Dress>)
      .filter((slot) => (before.wardrobe.equipped[slot] ?? null) !== dress[slot])
      .map((slot) => ({ type: 'wardrobe.equip', slot, id: dress[slot] ?? null }));
    if (avatar) commands.push({ type: 'profile.update', patch: { avatar } });
    for (const command of commands) {
      const result = useGame.getState().run(command);
      if (result.ok) continue;
      feel.softNo();
      toast({ text: t(`common.error.${result.error}`), key: 'refused' });
    }
    latest.current = NOTHING;
    setAhead(NOTHING);
  }, [t]);
  const change = (next: Ahead): void => {
    latest.current = next;
    setAhead(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latestKeep.current(), DRUM_MS);
  };
  const latestKeep = useRef(keep);
  latestKeep.current = keep;
  // whoever is quicker than that and already on the way out takes the hat along
  useEffect(() => () => latestKeep.current(), []);

  return {
    worn: useMemo(() => wear(equipped, ahead.dress), [equipped, ahead]),
    avatar: ahead.avatar ?? own,
    putOn: (dress) => change({ ...latest.current, dress: { ...latest.current.dress, ...dress } }),
    become: (avatar) => change({ ...latest.current, avatar }),
  };
}
