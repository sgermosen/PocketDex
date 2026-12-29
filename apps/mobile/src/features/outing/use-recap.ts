import type { Grant, Outing } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { nav } from '../../nav/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import type { StoryRef } from '../../state/stories.ts';
import { untoldStory } from '../../state/stories.ts';

export interface Recap {
  outing: Outing;
  /** What the campfire has given. */
  grants: Grant[];
  /** A story that was earned and never told. Chosen once, or its card would go away while it is told. */
  story: StoryRef | null;
}

/** Ends the walk that is running, once, and remembers what it was like. Without a walk there is no campfire: back to the globe. */
export function useRecap(): Recap | null {
  const [recap, setRecap] = useState<Recap | null>(null);
  const ended = useRef(false);
  useEffect(() => {
    // the screen may go to sleep and wake up again, the walk ends only once
    if (ended.current) return;
    ended.current = true;
    // the last steps still belong to this walk
    useWorld.getState().stop();
    const result = useGame.getState().run({ type: 'outing.end' });
    const end = result.ok ? result.events.find((event) => event.type === 'outing.ended') : undefined;
    if (!end) return nav.reset('globe');
    const { player, content } = useGame.getState();
    setRecap({ outing: end.outing, grants: end.grants, story: untoldStory(player, content) });
  }, []);
  return recap;
}
