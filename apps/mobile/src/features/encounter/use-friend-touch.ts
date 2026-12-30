import type { Species } from '@game/core';
import { useCallback, useEffect } from 'react';
import type { StageCue } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';

/** Children touch what they love. It answers with its voice and a hop, and a friend shows its trick once more. */
export function useFriendTouch(
  { mood, trick }: Pick<Species, 'mood' | 'trick'>,
  creature: string,
  { friend, on, cue }: { friend: boolean; on: boolean; cue: (cue: StageCue) => void },
): () => void {
  const stage = useStageApi();
  const touch = useCallback(() => {
    services.haptics.play('soft');
    services.audio.play(friend ? 'voice-happy' : `voice-${mood}`);
    cue(friend ? { cue: 'trick', key: creature, trick: trick.id } : { cue: 'mistPuff' });
  }, [friend, mood, trick.id, creature, cue]);
  useEffect(() => {
    if (on)
      return stage.onTap((tap) => {
        if (tap.on === 'creature') touch();
      });
  }, [on, stage, touch]);
  return touch;
}
