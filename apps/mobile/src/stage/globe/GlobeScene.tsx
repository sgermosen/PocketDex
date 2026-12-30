/** The main screen: the neighbourhood as a toy world under glass, and everybody who can be met in it right now. */
import { targetOf } from '@game/core';
import { heightAt } from '@game/globe';
import { ViroNode } from '@reactvision/react-viro';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { KeeperLook, StageCreature, StageScene } from '../../contracts/stage.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { cameraNow } from '../camera/now.ts';
import { useWorldNode } from '../camera/world.ts';
import { director } from '../director.ts';
import { Air } from '../look/Air.tsx';
import { paintAll } from '../look/materials.ts';
import { asleep, mixHex, outdoors } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';
import { place } from '../place.ts';
import { themeOf } from '../scenes/colours.ts';
import { useGround } from '../targets.ts';
import { useCalm, useQuality } from '../use-quality.ts';
import { Edge, SnowGlobe, useGlass } from './Around.tsx';
import type { Walk } from './follow.ts';
import { createFollower } from './follow.ts';
import { Home, Props, Well } from './Landmarks.tsx';
import { useLampLight } from './lamp-light.ts';
import { mapWork } from './MapLayer.tsx';
import { Miniature } from './Miniature.tsx';
import { RoomLights } from './RoomLights.tsx';
import { useRising } from './rising.ts';
import { Trail } from './Trail.tsx';
import { useGlobeView } from './use-globe-view.ts';
import { useMap } from './use-map.ts';
import { useUnit } from './use-unit.ts';
import { Veil } from './Veil.tsx';
import { glassOf } from './view.ts';
import { Buddy, KeeperOutside, LanternLight, playerSpot, Way } from './Walkers.tsx';
import { Wild } from './Wild.tsx';

const SHADOW_M = 58;
/** In radii of the glass: all of the little world. */
const LITTLE_SHADOW = 2.4;
/** The foot lies flat on its mat, and a shadow that begins further away leaves a bright strip between them. */
const LITTLE_BIAS = 0.0008;
const MIDDLE: V3 = [0, 0, 0];
/** The light follows the player in steps, so that shadows do not tremble. */
const SHADOW_STEP_M = 12;
/** 1 = the walk has just begun, 0 = sunset, null = nobody is out today. */
function useDaylight(): number | null {
  return useGame((state) => {
    const outing = state.player?.outing;
    if (!outing) return null;
    if (outing.sunset || !outing.daylightMs) return 0;
    // eighths are enough: the light is worked out again for each of them
    return Math.ceil(clamp(1 - outing.activeMs / outing.daylightMs, 0, 1) * 8) / 8;
  });
}

export function GlobeScene({ scene }: { scene: Extract<StageScene, { kind: 'globe' }> }) {
  const quality = useQuality();
  const calm = useCalm();
  const map = useMap();
  const world = useWorldNode();
  const realm = useGame((state) => state.player?.realm) ?? '';
  const theme = themeOf(realm || undefined);
  const toys = useGame(
    (state) => state.content.realms.find(({ id }) => id === state.player?.realm) ?? state.content.realms[0],
  );
  const profile = useGame((state) => state.player?.profile);
  const equipped = useGame((state) => state.player?.wardrobe?.equipped);
  const buddyId = useGame((state) => state.player?.buddy);
  const friend = useGame((state) => (buddyId ? state.player?.creatures?.[buddyId] : undefined));
  const near = useWorld((state) => state.near);
  const wells = useWorld((state) => state.wells);
  const props = useStore(mapWork.store, (state) => state.props);
  const started = useStore(mapWork.store, (state) => state.near);
  const daylight = useDaylight();
  const dark = daylight === null || daylight < 0.3;
  const glass = useGlass(dark);

  const ground = useCallback((x: number, z: number): number => heightAt(map, { x, y: -z }), [map]);
  const [follower] = useState(() => createFollower(playerSpot()));
  const walker = useRef<Readonly<Walk>>(follower.now);
  const look = useMemo<KeeperLook | null>(
    () => (profile ? { avatar: profile.avatar, equipped: equipped ?? {} } : null),
    [profile, equipped],
  );
  const buddy = useMemo<StageCreature | null>(
    () =>
      friend ? { key: friend.uid, speciesId: friend.speciesId, prismatic: friend.prismatic, size: friend.size } : null,
    [friend],
  );

  const id = realm || 'meadow';
  const mood = useMemo(
    () => (daylight === null ? asleep(theme, { id }) : outdoors(theme, daylight, { id, reach: 0.3 })),
    [theme, id, daylight],
  );

  const { outside, low, globe, passed, fog } = useGlobeView(scene, map.radiusM, ground, follower);
  const swell = useLampLight(dark, outside);
  /** Nobody walks: the whole globe lies in the hands of somebody. */
  const held = scene.view === 'overview';
  const [streets, standing] = useRising('streets');
  const unit = useUnit(glassOf(map.radiusM), 0.2);
  // whoever comes down into the streets needs them behind the curtain already
  useEffect(() => (started || outside ? undefined : director.loading()), [started, outside]);

  const air = useRef<ViroNode>(null);
  const [shadowAt, setShadowAt] = useState<V3>(() => [playerSpot().x, 0, playerSpot().z]);
  useEffect(
    () =>
      loop.onFrame(() => {
        const { x, z } = follower.now;
        const y = ground(x, z);
        place(air, [x, y, z]);
        paintAll('stage_hole', [x, y + 1.7, z, cameraNow.scale < 1 ? 0 : 3.4]);
        setShadowAt((old) =>
          Math.hypot(old[0] - x, old[2] - z) < SHADOW_STEP_M ? old : [Math.round(x), y, Math.round(z)],
        );
      }),
    [follower, ground],
  );
  useEffect(() => () => paintAll('stage_hole', [0, 0, 0, 0]), []);

  // from outside there are no streets to walk to
  useGround((at) => (cameraNow.scale < 1 ? null : { on: 'ground', pos: { x: at[0], y: -at[2] } }));

  const guests = useMemo(() => {
    const { pos } = useWorld.getState();
    return [...near]
      .sort((a, b) => Math.hypot(a.pos.x - pos.x, a.pos.y - pos.y) - Math.hypot(b.pos.x - pos.x, b.pos.y - pos.y))
      .slice(0, quality.lively);
  }, [near, quality.lively]);
  const opened = useGate();

  return (
    <>
      <Weather
        mood={mood}
        shadowAt={low ? shadowAt : MIDDLE}
        shadowWidth={low ? SHADOW_M : LITTLE_SHADOW * unit}
        shadowMap={quality.shadowMap}
        shadowBias={low ? undefined : LITTLE_BIAS}
        fogAt={fog}
      />
      {outside && calm ? <Veil /> : null}
      <ViroNode ref={world}>
        <SnowGlobe
          radiusM={map.radiusM}
          accent={theme.accent}
          look={glass}
          air={theme.particles}
          globe={globe}
          onTouch={held ? swell : undefined}
          passed={passed}
          room={outside ? <RoomLights theme={theme} dark={dark} /> : null}
        >
          {outside && toys ? (
            <Miniature realm={toys} friend={buddy} dark={dark} held={held} glass={glassOf(map.radiusM)} />
          ) : null}
        </SnowGlobe>
        <ViroNode ref={streets} visible={standing}>
          {look ? <KeeperOutside look={look} follower={follower} ground={ground} /> : null}
          {buddy ? <Buddy key={buddy.key} creature={buddy} walker={walker} ground={ground} /> : null}
          <Trail walker={walker} ground={ground} steps={mixHex(theme.groundAlt, '#4a3a5c', 0.55)} />
          <Way ground={ground} color={mixHex(theme.accent, '#ffffff', 0.35)} />
          {guests.map((guest) => (
            <Wild key={guest.key} neighbour={guest} walker={walker} ground={ground} />
          ))}
          {wells.map((well) => (
            <Well key={well.key} well={well} realm={realm} accent={theme.accent} ground={ground} walker={walker} />
          ))}
          <Home map={map} ground={ground} accent={theme.accent} opened={opened} dark={dark} walker={walker} />
          <Props props={props} walker={walker} most={Math.round(quality.lively * 1.2)} />
          <Edge radiusM={map.radiusM} walker={walker} />
        </ViroNode>
      </ViroNode>
      {outside ? null : (
        <>
          {dark ? <LanternLight walker={walker} ground={ground} strength={70} /> : null}
          <ViroNode ref={air}>
            <Air kind={mood.air} room={[16, 7, 16]} at={[0, 6, -4]} size={0.42} amount={90} />
          </ViroNode>
        </>
      )}
    </>
  );
}

/** How far the way to the next chapter is done, 0 to 1. */
function useGate(): number {
  return useGame((state) => {
    const player = state.player;
    const progress = player?.realm ? player.realms?.[player.realm] : undefined;
    const stage = progress && state.content.realms.find((one) => one.id === player?.realm)?.stages[progress.stage];
    if (!stage) return progress?.cleared ? 1 : 0;
    const done = progress.stages[stage.id];
    const parts = stage.goals.map((goal, i) => clamp((done?.goals[i] ?? 0) / Math.max(1, targetOf(goal)), 0, 1));
    return parts.length ? Math.round((parts.reduce((sum, part) => sum + part, 0) / parts.length) * 15) / 15 : 0;
  });
}
