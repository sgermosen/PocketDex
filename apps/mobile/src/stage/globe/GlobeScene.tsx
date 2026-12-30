/** The main screen: the neighbourhood as a toy world under glass, and everybody who can be met in it right now. */
import { targetOf } from '@game/core';
import { heightAt } from '@game/globe';
import { ViroNode } from '@reactvision/react-viro';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { KeeperLook, StageCreature, StageScene } from '../../contracts/stage.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { cameraNow } from '../camera/now.ts';
import { rig } from '../camera/rig.ts';
import { TRUE_M, useWorldNode } from '../camera/world.ts';
import { director } from '../director.ts';
import { Air } from '../look/Air.tsx';
import { paint, paintAll } from '../look/materials.ts';
import { asleep, mixHex, outdoors } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';
import { place } from '../place.ts';
import { themeOf } from '../scenes/colours.ts';
import { useFrameSize } from '../scenes/use-shot.ts';
import { useGround } from '../targets.ts';
import { useCalm, useQuality } from '../use-quality.ts';
import { Edge, SnowGlobe, useGlass } from './Around.tsx';
import type { Walk } from './follow.ts';
import { cameraOfHeading, cameraTowards, createFollower, createLazyTurn, headingOfYaw } from './follow.ts';
import { Home, Props, Well } from './Landmarks.tsx';
import { mapWork, useMap } from './MapLayer.tsx';
import { Trail } from './Trail.tsx';
import { FOLLOW_ZOOM, followShot, overviewShot, wayBetween } from './view.ts';
import { Buddy, KeeperOutside, LanternLight, playerSpot, Way } from './Walkers.tsx';
import { Wild } from './Wild.tsx';

/** The camera leaves the fingers' choice alone for this long. */
const HANDS_OFF_S = 10;
const SHADOW_M = 58;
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

/** Degrees to each side in which somebody is well in the picture of an upright phone. */
const IN_VIEW = 8;
/** Turn of the camera towards somebody near. null = nobody, or so close that every direction is right. */
function towards(key: string | undefined, { x, z }: Readonly<Walk>): number | null {
  const it = key === undefined ? undefined : useWorld.getState().near.find((one) => one.key === key);
  if (!it) return null;
  const [east, south] = [it.pos.x - x, -it.pos.y - z];
  return Math.hypot(east, south) < 4 ? null : cameraTowards(east, south);
}

export function GlobeScene({ scene }: { scene: Extract<StageScene, { kind: 'globe' }> }) {
  const wide = scene.view === 'overview';
  const quality = useQuality();
  const calm = useCalm();
  const map = useMap();
  const world = useWorldNode();
  const theme = themeOf(useGame((state) => state.player?.realm));
  const realm = useGame((state) => state.player?.realm) ?? '';
  const profile = useGame((state) => state.player?.profile);
  const equipped = useGame((state) => state.player?.wardrobe?.equipped);
  const buddyId = useGame((state) => state.player?.buddy);
  const friend = useGame((state) => (buddyId ? state.player?.creatures?.[buddyId] : undefined));
  const near = useWorld((state) => state.near);
  const wells = useWorld((state) => state.wells);
  const props = useStore(mapWork.store, (state) => state.props);
  const started = useStore(mapWork.store, (state) => state.near);
  const daylight = useDaylight();
  const glass = useGlass();
  const dark = daylight === null || daylight < 0.3;

  // the curtain waits until the streets around the player are there
  useEffect(() => (started ? undefined : director.loading()), [started]);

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
  const fog = useRef<[number, number]>([60, 200]);
  useEffect(() => paint('lamp', 'stage_lamp', [dark ? 1 : 0.6, 0, 0, 0]), [dark]);

  // ---------------------------------------------------------------- camera
  const frame = useFrameSize();
  const { lookAt } = scene;
  const latest = useRef({ wide, frame, calm, radiusM: map.radiusM, ground, lookAt });
  useEffect(() => {
    latest.current = { wide, frame, calm, radiusM: map.radiusM, ground, lookAt };
  });
  const [lazy] = useState(() => createLazyTurn(cameraOfHeading(useWorld.getState().headingDeg)));
  const air = useRef<ViroNode>(null);
  const [shadowAt, setShadowAt] = useState<V3>(() => [playerSpot().x, 0, playerSpot().z]);

  useEffect(() => {
    lazy.set(rig.yaw);
    rig.settleYaw(rig.yaw);
    rig.allow(
      wide ? { yaw: null, pitch: [14, 78], zoom: [0.3, 1.12] } : { yaw: null, pitch: [6, 66], zoom: FOLLOW_ZOOM },
    );
  }, [wide, lazy]);
  useEffect(() => {
    // the first picture of the set: from above, coming down when the curtain opens
    const { x, z } = follower.now;
    lazy.set(cameraOfHeading(useWorld.getState().headingDeg));
    const { wide: far, frame: size, calm: still, radiusM, ground: high } = latest.current;
    const home = far
      ? overviewShot(radiusM, lazy.yaw, size.screen, size.margins)
      : followShot([x, high(x, z), z], lazy.yaw, 1, size.screen, size.margins);
    rig.jump(still || far ? home : { ...home, pitch: home.pitch + 16, distance: home.distance * 1.9 });
    return loop.onFrame(({ dt, time }) => {
      const { wide: overview, frame: area, calm: quiet, radiusM: reach, ground: hill } = latest.current;
      const now = follower.now;
      const feet: V3 = [now.x, hill(now.x, now.z), now.z];
      const way = now.walking ? cameraOfHeading(headingOfYaw(now.yaw)) : towards(latest.current.lookAt, now);
      if (!overview && !quiet && way !== null && rig.untouched > HANDS_OFF_S) {
        if (Math.abs(rig.yaw - lazy.yaw) > 0.01) {
          // what the fingers have turned is the new beginning
          lazy.set(rig.yaw);
          rig.settleYaw(rig.yaw);
        }
        lazy.step(way, dt, now.walking ? undefined : IN_VIEW);
      }
      const base = overview ? lazy.yaw + (quiet ? 0 : time * 1.6) : lazy.yaw;
      const zoom = overview ? 1 : rig.zoomed;
      const close = followShot(feet, base, zoom, area.screen, area.margins);
      const far = overviewShot(reach, base, area.screen, area.margins);
      // the camera looks ahead of the keeper in the direction that the fingers have chosen
      const turned = followShot(feet, rig.yaw, zoom, area.screen, area.margins);
      rig.aim(
        wayBetween({ ...close, target: turned.target }, far, rig.shot.distance, overview),
        overview || rig.shot.distance > TRUE_M ? 0.3 : 0.14,
      );

      const { distance } = rig.shot;
      const { scale } = cameraNow;
      const open = distance > TRUE_M ? 3 * reach : 0;
      fog.current = [(distance * 0.9 + 38 + open) * scale, (distance + 172 + open * 2) * scale];
      place(air, feet);
      paintAll('stage_hole', [feet[0], feet[1] + 1.7, feet[2], scale < 1 ? 0 : 3.4]);
      const { x: sx, z: sz } = now;
      setShadowAt((old) =>
        Math.hypot(old[0] - sx, old[2] - sz) < SHADOW_STEP_M ? old : [Math.round(sx), feet[1], Math.round(sz)],
      );
    });
  }, [follower, lazy]);

  useEffect(() => () => paintAll('stage_hole', [0, 0, 0, 0]), []);

  useGround((at) => {
    const { scale } = cameraNow;
    return { on: 'ground', pos: { x: at[0] / scale, y: -at[2] / scale } };
  });

  const guests = useMemo(() => {
    const { pos } = useWorld.getState();
    return [...near]
      .sort((a, b) => Math.hypot(a.pos.x - pos.x, a.pos.y - pos.y) - Math.hypot(b.pos.x - pos.x, b.pos.y - pos.y))
      .slice(0, quality.lively);
  }, [near, quality.lively]);
  const shadowed = quality.shadowMap > 0 && !wide;
  const opened = useGate();

  return (
    <>
      <Weather
        mood={mood}
        shadowAt={shadowAt}
        shadowWidth={SHADOW_M}
        shadowMap={shadowed ? quality.shadowMap : 0}
        fogAt={fog}
      />
      <ViroNode ref={world}>
        {look ? <KeeperOutside look={look} follower={follower} ground={ground} /> : null}
        <SnowGlobe radiusM={map.radiusM} accent={theme.accent} look={glass} />
        <ViroNode visible={!wide}>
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
      {dark ? <LanternLight walker={walker} ground={ground} strength={70} /> : null}
      {wide ? null : (
        <ViroNode ref={air}>
          <Air kind={mood.air} room={[16, 7, 16]} at={[0, 6, -4]} size={0.42} amount={90} />
        </ViroNode>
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
