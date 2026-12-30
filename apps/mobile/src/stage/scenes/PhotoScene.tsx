/** Friends side by side for a picture, in the scenery of a globe. The only scene that is ever photographed. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef } from 'react';
import type { StageCreature, StageScene } from '../../contracts/stage.ts';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { PODIUM, podium } from '../clay/podium.ts';
import { burst } from '../effects/Effects.tsx';
import { MIST_PUFF } from '../effects/recipes.ts';
import { findModel } from '../files/models.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { clamp } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import { Island } from './Island.tsx';
import type { Place, Size } from './photo-group.ts';
import { groundOf, groupOf, KEEPER } from './photo-group.ts';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

/** How much of the picture the group fills. The rest is for the frame. */
const SHARE = 0.85;
const GROUND = { radius: 9, flat: 2.2 };
/** A long tail may reach out of the picture, a face may not. */
const sizeOf = (creature: StageCreature): Size => {
  const tall = stageHeight(creature);
  return { tall, wide: tall * clamp(findModel(creature.speciesId)?.wide ?? 1, 0.7, 1.45) };
};
/** Whoever joins later comes in from the side on which it will stand. */
const outside = ({ at }: Place): Pose2 => ({ x: at.x < 0 ? -3 : 3, z: at.z - 0.2, yaw: at.yaw });

export function PhotoScene({ scene }: { scene: Extract<StageScene, { kind: 'photo' }> }) {
  const { creatures, keeper } = scene;
  const quality = useQuality();
  const theme = themeOf(scene.realm);
  const realm = realmOf(scene.realm);
  const everybody = creatures.map(({ key, speciesId, size }) => `${key}:${speciesId}:${size}`).join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: another pose is not another group
  const group = useMemo(() => groupOf(creatures.map(sizeOf), keeper !== undefined), [everybody, keeper !== undefined]);
  const ground = useMemo(() => groundOf(group), [group]);

  // the picture is never wider than it is high, so a wide group needs its width upwards as well: on a tablet the free middle is wider than that
  const distance = useFit(group.width, Math.max(group.height, group.width), 34, SHARE);
  useShot(
    // a wide group leaves room above and below: most of it belongs to the sky, not to the ground in front of the feet
    { target: [0, Math.max(group.height * 0.48, group.width * 0.46), 0], yaw: 0, pitch: 7, distance, fov: 34 },
    { yaw: 40, pitch: [3, 30], zoom: [0.55, 1.35] },
  );
  const clear = Math.round(distance + 1.5);
  const mood = useMemo(() => miniature(theme, scene.realm, { clear }), [theme, scene.realm, clear]);

  /** Who was there when the curtain opened. Everybody else walks in. */
  const first = useRef<ReadonlySet<string>>(new Set(creatures.map(({ key }) => key)));
  const keeperFirst = useRef(keeper !== undefined);
  const before = useRef(new Map<string, { place: Place; height: number }>());
  useEffect(() => {
    const now = new Map(
      creatures.map((one, i) => [one.key, { place: group.friends[i]!, height: stageHeight(one) }] as const),
    );
    for (const [key, { place, height }] of before.current)
      if (!now.has(key)) burst({ recipe: MIST_PUFF, at: [place.at.x, place.raised, place.at.z], height });
    before.current = now;
  }, [creatures, group]);

  return (
    <>
      <Weather mood={mood} shadowWidth={6} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={scene.realm} shape={GROUND} horizon={9} />
      {realm ? <Scenery realm={realm} layout="encounter" room={1.35} /> : null}
      {group.podium ? (
        <ViroNode position={[group.podium.x, PODIUM.height, group.podium.z]}>
          <Made
            name={`podium-${theme.accent.slice(1)}`}
            build={() => writeGlb(podium(theme.accent).document('podium'))}
          />
        </ViroNode>
      ) : null}
      {creatures.map((creature, i) => {
        const place = group.friends[i]!;
        return (
          <Figure
            key={creature.key}
            creature={creature}
            height={stageHeight(creature)}
            at={place.at}
            {...(first.current.has(creature.key) ? {} : { from: outside(place) })}
            ground={ground}
            speed={2}
            clip={creature.clip ?? 'idle'}
          />
        );
      })}
      {keeper && group.keeper ? (
        <Figure
          keeper={keeper}
          height={KEEPER.tall}
          at={group.keeper.at}
          {...(keeperFirst.current ? {} : { from: outside(group.keeper) })}
          ground={ground}
          speed={2}
        />
      ) : null}
      <Air kind={mood.air} room={[2.6, 1.5, 2]} at={[0, 1.4, -0.4]} size={0.05} amount={70} />
    </>
  );
}
