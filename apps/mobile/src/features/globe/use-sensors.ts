import type { WalkMode } from '@game/core';
import { WALK_MODES } from '@game/core';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { services } from '../../services/index.ts';
import { useDevice, useGame, useWorld } from '../../state/index.ts';

const MODE = 'ui:mode';

/** How this family walks: what was chosen last, as long as the grown-up still allows it. */
export function useWay(): { mode: WalkMode; modes: Record<WalkMode, boolean>; choose(mode: WalkMode): void } {
  const modes = useGame((g) => g.player.safety.modes);
  const chosen = useGame((g) => WALK_MODES[g.player.flags[MODE] ?? WALK_MODES.indexOf('steps')] ?? 'steps');
  const mode = modes[chosen] ? chosen : (WALK_MODES.find((one) => one !== 'gps' && modes[one]) ?? 'steps');
  const choose = useCallback((next: WalkMode): void => {
    useGame.getState().run({ type: 'flag', key: MODE, value: WALK_MODES.indexOf(next) });
    void useWorld.getState().start(next);
  }, []);
  return { mode, modes, choose };
}

/**
 * The sensors run from the handshake to the campfire, and only this screen switches them. It never stops them on its way
 * out: the globe goes to sleep under every other screen, and the walk goes on.
 */
export function useSensors(walking: boolean, mode: WalkMode): void {
  useEffect(() => {
    const world = useWorld.getState();
    if (walking && world.sensors === 'idle') void world.start(mode);
    if (!walking && world.sensors !== 'idle') world.stop();
  }, [walking, mode]);

  // somebody has said yes in the settings of the phone, or the streets have arrived
  const streets = useDevice((d) => d.region === 'ready');
  useEffect(() => {
    if (!walking) return;
    const again = (): void => {
      const { sensors, start } = useWorld.getState();
      if (sensors === 'denied' || (sensors === 'noMap' && streets)) void start(mode);
    };
    if (streets) again();
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'active') again();
    });
    return () => watching.remove();
  }, [walking, mode, streets]);

  // while they walk nobody touches the phone, and in the dark some phones stop counting steps
  useEffect(() => services.device.keepAwake(walking), [walking]);
}
