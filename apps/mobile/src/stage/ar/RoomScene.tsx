/** Friends in the real room: the camera behind them, our light on them, and their shadow on the own carpet. */
import {
  ViroARScene,
  ViroBox,
  ViroDirectionalLight,
  ViroGameLoop,
  ViroLightingEnvironment,
  ViroNode,
  ViroQuad,
} from '@reactvision/react-viro';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useStore } from 'zustand';
import type { AssetSource } from '../../contracts/services.ts';
import type { ArMode, StageCreature } from '../../contracts/stage.ts';
import { trueHeight } from '../actors/Creature.tsx';
import { answerCue, castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { cameraNow } from '../camera/now.ts';
import { tick } from '../clock.ts';
import { director } from '../director.ts';
import { burst, Effects } from '../effects/Effects.tsx';
import { CONFETTI, MIST_PUFF } from '../effects/recipes.ts';
import { useMade } from '../files/made.ts';
import { findModel } from '../files/models.ts';
import { SUN } from '../look/groups.ts';
import { engineName, materialInUse, paintAll } from '../look/materials.ts';
import type { RoomLight } from '../look/moods.ts';
import { realRoom, roomLightOf } from '../look/moods.ts';
import { Seal } from '../look/Seal.tsx';
import { paintStudio } from '../look/studio.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp, ease, mix } from '../math.ts';
import { place } from '../place.ts';
import type { EncounterCastProps } from '../scenes/EncounterCast.tsx';
import { EncounterCast } from '../scenes/EncounterCast.tsx';
import { useCue } from '../scenes/use-cue.ts';
import { useQuality } from '../use-quality.ts';
import type { Spot } from './floor.ts';
import { arcOf, floatTo, fromPlace } from './floor.ts';
import { room, roomStore } from './room.ts';
import { TableGlobe, TableMap } from './TableGlobe.tsx';

/** Tests have no camera: a painted room stands around the friends. Phones do not contain it. */
const Pretend =
  process.env.EXPO_PUBLIC_HARNESS === '1' && Platform.OS === 'web'
    ? (require('./PretendRoom.tsx') as typeof import('./PretendRoom.tsx')).PretendRoom
    : null;

type SceneProps = ComponentProps<typeof ViroARScene>;
const eyes: Pick<SceneProps, 'onCameraTransformUpdate'> = {
  onCameraTransformUpdate({ position, forward }) {
    room.eye(position, forward);
    cameraNow.position = position as V3;
  },
};
const floors: Pick<SceneProps, 'onAnchorFound' | 'onAnchorUpdated' | 'onAnchorRemoved'> = {
  onAnchorFound: (anchor) => room.found(anchor as unknown as Parameters<typeof room.found>[0]),
  onAnchorUpdated: (anchor) => room.found(anchor as unknown as Parameters<typeof room.found>[0]),
  onAnchorRemoved: (anchor) => anchor && room.gone(anchor),
};
/** A painted room says itself how bright it is and how well one sees there. */
const senses: Pick<SceneProps, 'onTrackingUpdated' | 'onAmbientLightUpdate'> = Pretend
  ? {}
  : {
      onTrackingUpdated: (state, reason) => room.tracking(state, reason),
      onAmbientLightUpdate: ({ intensity }) => room.light(intensity),
    };

export function RoomScene() {
  const spot = useStore(roomStore, (view) => view.spot);
  const awake = useStore(roomStore, (view) => view.awake);
  const tabletop = useStore(roomStore, (view) => view.mode?.mode === 'tabletop');

  useEffect(() => {
    if (!awake) return director.loading(true, 'camera');
  }, [awake]);
  useEffect(() => {
    cameraNow.scale = 1;
    // the air of a living room is clear. The time goes on, because the Mist needs it
    return loop.onFrame(({ time }) => {
      paintAll('stage_fog', [0, 0, 0, 0]);
      paintAll('stage_fog_shape', [20, 60, 1, time % 3600]);
    });
  }, []);

  return (
    <ViroARScene anchorDetectionTypes={['planesHorizontal']} {...eyes} {...floors} {...senses}>
      <ViroGameLoop onUpdate={tick} />
      <Light at={spot?.position ?? null} yaw={spot?.yaw ?? 0} width={tabletop ? TABLE_WIDTH : SHADOW_WIDTH} />
      {tabletop ? <TableMap /> : null}
      {Pretend ? <Pretend /> : null}
      {spot ? (
        // a direct child of the scene: the engine ties it to the real floor
        <ViroNode key={spot.position.join()} position={spot.position} rotation={[0, spot.yaw, 0]}>
          <Place spot={spot} />
          <Effects />
        </ViroNode>
      ) : null}
      <Seal />
    </ViroARScene>
  );
}

/** Metres around the place in which shadows are sharp. */
const SHADOW_WIDTH = 3.2;
/** Around the globe on the table: its houses are as small as crumbs, and so are their shadows. */
const TABLE_WIDTH = 0.8;
/** The sun of the window: as bright as the phone says, but never so dark that a face is lost, and never so bright that it burns. */
const sunOf = (measured: number): number => clamp(measured / 1000, 0.35, 1.3);

function Light({ at, yaw, width }: { at: V3 | null; yaw: number; width: number }) {
  const quality = useQuality();
  const measured = useStore(roomStore, (view) => view.light);
  const [level, setLevel] = useState<RoomLight>(() => roomLightOf(measured, 'normal'));
  useEffect(() => setLevel((before) => roomLightOf(measured, before)), [measured]);
  const { name, studio, key } = useMemo(() => realRoom(level), [level]);

  const file = useMade(`studio-${name}.hdr`, () => paintStudio(studio));
  // the old light stays until the new one is there
  const [environment, setEnvironment] = useState<AssetSource | null>(null);
  useEffect(() => {
    if (file) setEnvironment(file);
  }, [file]);

  const wanted = useRef(sunOf(measured));
  wanted.current = sunOf(measured);
  const [sun, setSun] = useState(wanted.current);
  useEffect(() => {
    let [now, shown] = [wanted.current, wanted.current];
    return loop.onFrame(({ dt }) => {
      now = mix(now, wanted.current, ease(0.3, dt));
      if (Math.abs(now - shown) < 0.03) return;
      shown = now;
      setSun(now);
    });
  }, []);

  // it shines over the shoulder of whoever holds the phone, so faces are bright and shadows fall behind
  const a = (yaw * Math.PI) / 180;
  const [x, y, z] = key.from;
  const from: V3 = [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
  const [px, py, pz] = at ?? [0, 0, 0];
  const far = width * 1.6;
  return (
    <>
      {environment ? <ViroLightingEnvironment source={environment as { uri: string }} /> : null}
      <ViroDirectionalLight
        color={key.color}
        intensity={key.intensity * sun}
        direction={[-from[0], -from[1], -from[2]]}
        influenceBitMask={SUN}
        castsShadow={quality.shadowMap > 0}
        shadowMapSize={Math.max(512, quality.shadowMap)}
        shadowOpacity={key.shadow}
        shadowOrthographicSize={width}
        shadowOrthographicPosition={[px + from[0] * far, py + from[1] * far, pz + from[2] * far]}
        shadowNearZ={far * 0.2}
        shadowFarZ={far * 2.4}
        shadowBias={0.00125 * width}
      />
    </>
  );
}

/** Metres. Behind a small carpet there is a wall, so nobody goes further than this from the first place, and nobody runs into the phone. */
const REACH = 1.4;
const KEEP_OFF = 0.7;
/** Everything of the floor that can be called to, and that takes a shadow. */
const FLOOR_WIDTH = 5;

/** Everybody who was asked into the room. Their +z looks at the phone. */
function Place({ spot }: { spot: Spot }) {
  const mode = useStore(roomStore, (view) => view.mode);
  useEffect(() => materialInUse('shade'), []);
  const [middle, setMiddle] = useState<Pose2>({ x: 0, z: 0, yaw: 0 });
  const comeHere = useCallback(
    (touched: V3): void => {
      const phone = fromPlace(spot, cameraNow.position);
      let { x, z } = fromPlace(spot, touched);
      const far = Math.hypot(x, z);
      if (far > REACH) [x, z] = [(x / far) * REACH, (z / far) * REACH];
      if (Math.hypot(phone.x - x, phone.z - z) < KEEP_OFF) return;
      room.touched();
      setMiddle({ x, z, yaw: (Math.atan2(phone.x - x, phone.z - z) * 180) / Math.PI });
    },
    [spot],
  );
  const tabletop = mode?.mode === 'tabletop';
  const floor = tabletop ? TABLE_WIDTH : FLOOR_WIDTH;
  const away = Math.hypot(...(Object.values(fromPlace(spot, cameraNow.position)) as [number, number]));
  const [distance] = useState(() => clamp(away, 1.2, 3));

  return (
    <>
      <ViroQuad
        arShadowReceiver
        materials={[engineName('shade')]}
        position={[0, 0.003, 0]}
        rotation={[-90, 0, 0]}
        width={floor}
        height={floor}
        lightReceivingBitMask={SUN}
        shadowCastingBitMask={0}
        {...(tabletop ? { ignoreEventHandling: true } : { onClick: (at) => comeHere(at as V3) })}
      />
      {mode ? <Guests mode={mode} middle={middle} spot={spot} distance={distance} /> : null}
    </>
  );
}

function Guests({ mode, ...where }: { mode: ArMode; middle: Pose2; spot: Spot; distance: number }) {
  switch (mode.mode) {
    case 'encounter':
      return <Encounter key={mode.creature.key} mode={mode} {...where} />;
    case 'photo':
      return <Group creatures={mode.creatures} {...where} />;
    case 'tabletop':
      return <TableGlobe />;
  }
}

/** Two metres and a puff, because there is a wall. */
const LEAVES: EncounterCastProps['leaveTo'] = { x: 0.7, z: -1.75, yaw: 158, after: 2.6, puff: true };

interface Where {
  middle: Pose2;
  spot: Spot;
}
function Encounter({ mode, middle, spot }: Where & { mode: Extract<ArMode, { mode: 'encounter' }> }) {
  const { creature, mist, charm } = mode;
  const height = trueHeight(creature);
  useShared([{ creature, height }]);
  const floor = spot.position[1];
  const floats = useCallback(
    (from: Readonly<Pose2>): V3 =>
      floatTo(from, { ...fromPlace(spot, cameraNow.position), y: cameraNow.position[1] - floor }, height),
    [spot, floor, height],
  );
  return (
    <>
      <EncounterCast
        creature={creature}
        mist={mist}
        {...(charm ? { charm } : {})}
        height={height}
        speed={Math.max(0.5, height)}
        at={middle}
        floor={floor}
        leaveTo={LEAVES}
        floats={floats}
        onReady={() => arrive({ creature, height })}
      />
      <Touch creature={creature} height={height} />
    </>
  );
}

/** Up to three on an arc, all of them looking into the camera. */
function Group({ creatures, middle, distance }: Where & { creatures: StageCreature[]; distance: number }) {
  const guests = creatures.slice(0, 3).map((creature) => ({ creature, height: trueHeight(creature) }));
  useShared(guests);
  const arc = arcOf(
    guests.map(({ creature, height }) => height * clamp(findModel(creature.speciesId)?.wide ?? 1, 0.6, 1.2)),
    distance,
  );
  const before = useRef(new Map<string, Guest>());
  useEffect(() => {
    const now = new Map(guests.map((guest) => [guest.creature.key, guest]));
    // whoever goes home leaves a little Mist behind
    for (const [key, guest] of before.current)
      if (!now.has(key)) burst({ recipe: MIST_PUFF, ...guest, at: feetOf(guest) });
    before.current = now;
  });
  return (
    <>
      {guests.map(({ creature, height }, i) => {
        const { x, z, yaw } = arc[i]!;
        return (
          <ViroNode key={creature.key}>
            <Figure
              creature={creature}
              height={height}
              at={{ x: middle.x + x, z: middle.z + z, yaw: middle.yaw + yaw }}
              speed={Math.max(0.6, height)}
              clip={creature.clip ?? 'idle'}
              onReady={() => arrive({ creature, height })}
            />
            <Touch creature={creature} height={height} />
          </ViroNode>
        );
      })}
    </>
  );
}

interface Guest {
  creature: StageCreature;
  height: number;
}
const feetOf = ({ creature }: Guest): V3 => castMember(creature.key)?.feet() ?? [0, 0, 0];
/** Somebody does not simply appear on a carpet: a puff of Mist, and there it is, with a little hop. */
function arrive(guest: Guest): void {
  burst({ recipe: MIST_PUFF, at: feetOf(guest), height: guest.height });
  castMember(guest.creature.key)?.actor()?.hop();
}

/** What a screen may ask in every mode. Nobody shakes the camera: it is in somebody's hand. */
function useShared(guests: readonly Guest[]): void {
  useCue((cue) => {
    if (answerCue(cue) || cue.cue !== 'confetti') return;
    for (const guest of guests.slice(0, 1)) burst({ recipe: CONFETTI, at: feetOf(guest), height: guest.height * 1.2 });
  });
}

/** What a finger finds: a box around the friend that nobody sees. */
function Touch({ creature: { key }, height }: Guest) {
  const node = useRef<ViroNode>(null);
  useEffect(() => materialInUse('touch'), []);
  useEffect(
    () =>
      loop.onFrame(() => {
        const feet = castMember(key)?.feet();
        if (feet) place(node, [feet[0], feet[1] + height * 0.5, feet[2]]);
      }),
    [key, height],
  );
  return (
    <ViroNode ref={node} position={[0, height * 0.5, 0]}>
      <ViroBox
        width={height * 0.85}
        height={height}
        length={height * 0.85}
        materials={[engineName('touch')]}
        shadowCastingBitMask={0}
        lightReceivingBitMask={0}
        onClick={() => {
          const actor = castMember(key)?.actor();
          // somebody who has gone home
          if (!actor) return;
          actor.hop();
          director.tap({ on: 'creature', key });
        }}
      />
    </ViroNode>
  );
}
