import type { WalkMode } from '@game/core';
import { MINUTE, WALK_MODES } from '@game/core';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { services } from '../../services/index.ts';
import { useDevice, useGame, useWorld } from '../../state/index.ts';
import { WAY_FLAG, wayOf } from '../../state/way.ts';

/** How this family walks: what was chosen last, as long as the grown-up still allows it. */
export function useWay(): { mode: WalkMode; modes: Record<WalkMode, boolean>; choose(mode: WalkMode): void } {
  const modes = useGame((g) => g.player.safety.modes);
  const mode = useGame((g) => wayOf(g.player));
  const choose = useCallback((next: WalkMode): void => {
    useGame.getState().run({ type: 'flag', key: WAY_FLAG, value: WALK_MODES.indexOf(next) });
    void useWorld.getState().start(next);
  }, []);
  return { mode, modes, choose };
}

/** A walk asks at its beginning. Whoever closes the app and comes back to the same walk later has answered already. */
const BEGINNING_MS = 2 * MINUTE;
const hasJustBegun = (): boolean => {
  const { outing } = useGame.getState().player;
  return outing !== null && services.clock.now() - outing.startedAt < BEGINNING_MS;
};

/**
 * The sensors run from the handshake to the campfire, and only this screen switches them. It never stops them on its way
 * out: the globe goes to sleep under every other screen, and the walk goes on.
 */
export function useSensors(walking: boolean, mode: WalkMode): void {
  useEffect(() => {
    const world = useWorld.getState();
    if (walking && world.sensors === 'idle') void world.start(mode, { ask: hasJustBegun() });
    if (!walking && world.sensors !== 'idle') world.stop();
  }, [walking, mode]);

  // somebody has said yes in the settings of the phone, or the streets have arrived. Android sends the app to the background for its
  // question: whoever asked here would ask again after every "no"
  const streets = useDevice((d) => d.region === 'ready');
  useEffect(() => {
    if (!walking) return;
    const again = (): void => {
      const { sensors, start } = useWorld.getState();
      if (sensors === 'denied' || (sensors === 'noMap' && streets)) void start(mode, { ask: false });
    };
    if (streets) again();
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'active') again();
    });
    return () => watching.remove();
  }, [walking, mode, streets]);
}
