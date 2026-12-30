import { useEffect, useState } from 'react';
import { useDebugWeather } from '../../debug/registry.ts';
import { createGlide, isAtEdge, soundAround, stepOn } from '../../services/shared/walk-sound.ts';
import { TOO_FAR_M } from '../../stage/globe/follow.ts';
import { walkSound } from '../../stage/globe/sound.ts';
import { useStageMissing } from '../../stage/index.ts';
import { useDevice, useGame, useWorld } from '../../state/index.ts';
import { sunOf } from './now.ts';

/** Steps on what lies below, and one sound of the world around, for as long as `on` says that the family is with its globe. */
export function useWalkSound(on: boolean): void {
  const { outing, realm, profile } = useGame((g) => g.player);
  const theme = useGame((g) => g.content.realms.find(({ id }) => id === realm)?.theme);
  const air = useDebugWeather((weather) => weather.air) ?? theme?.particles ?? 'none';
  const atEdge = useAtEdge() && outing !== null;
  // a keeper on wheels rolls
  const step = profile.avatar.aid === 'wheelchair' ? null : stepOn(theme?.floor);
  const around = soundAround({ air, sun: outing && sunOf(outing), atEdge });
  useEffect(() => {
    if (!on) return;
    walkSound.hear({ step, around });
    return () => walkSound.hear(null);
  }, [on, step, around]);

  const flat = useStageMissing();
  useFlatSteps(on && flat && outing !== null);
}

function useAtEdge(): boolean {
  const [was, setWas] = useState(false);
  const is = useWorld(({ pos, map }) => map !== null && isAtEdge(Math.hypot(pos.x, pos.y), map.radiusM, was));
  if (is !== was) setWas(is);
  return is;
}

/** Without the 3D picture the keeper glides from place to place. Where it jumps nobody walks (stage/flat/place.ts). */
function useFlatSteps(on: boolean): void {
  const jumps = useDevice((state) => state.settings.batterySaver);
  useEffect(() => {
    if (!on || jumps) return;
    const glide = createGlide(walkSound.walk, () => performance.now());
    const watching = useWorld.subscribe(({ pos }, { pos: before }) => {
      const metres = Math.hypot(pos.x - before.x, pos.y - before.y);
      if (pos !== before && metres <= TOO_FAR_M) glide.go(metres);
    });
    return () => {
      watching();
      glide.stop();
    };
  }, [on, jumps]);
}
