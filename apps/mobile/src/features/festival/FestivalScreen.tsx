import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useMemo, useState } from 'react';
import { nav, useMusic } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { useCoversStage } from '../../ui/index.ts';
import { PosterOnWall } from './PosterOnWall.tsx';
import { postersOf, stepOf } from './poster.ts';

/** The poster of the festival that is on. Between two festivals it is that of the next one. */
export function FestivalScreen() {
  const day = useGame((g) => g.player.day);
  const quests = useGame((g) => g.player.quests);
  const profile = useGame((g) => g.player.profile);
  const content = useGame((g) => g.content);
  const music = useGame((g) => g.content.realmById.get(g.player.realm)?.theme.music ?? null) as MusicId | null;
  const { now, next } = useMemo(() => postersOf({ day, quests, profile }, content), [day, quests, profile, content]);
  /** Several at once: the one with a present comes first, and it stays until somebody touches another one. */
  const [front, setFront] = useState(() => now.find((one) => stepOf(one).do === 'collect')?.event.id);
  const poster = now.find(({ event }) => event.id === front) ?? now[0];
  useMusic(poster ? 'festival' : music);
  useCoversStage();
  const event = poster?.event ?? next;
  // the operators can take every festival down, also while somebody looks at one. An empty wall would have no way back
  useEffect(() => {
    if (!event) nav.back();
  }, [event]);
  if (!event) return null;
  return (
    <PosterOnWall
      key={poster?.run ?? event.id}
      event={event}
      {...(poster ? { poster } : {})}
      several={now.length > 1 ? now : []}
      onTurn={setFront}
    />
  );
}
