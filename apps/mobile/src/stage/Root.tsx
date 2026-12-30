/** What the engine shows: one camera, one clock and the set that the director asks for. */
import { ViroCamera, ViroGameLoop, ViroNode, ViroScene } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { StageCue, StageScene } from '../contracts/stage.ts';
import { castMember } from './actors/cast.ts';
import { cameraNow } from './camera/now.ts';
import { rig } from './camera/rig.ts';
import { poseOf } from './camera/shots.ts';
import { scaleFor, scaleWorlds } from './camera/world.ts';
import { director } from './director.ts';
import { burst, Effects } from './effects/Effects.tsx';
import { CONFETTI } from './effects/recipes.ts';
import { GlobeScene } from './globe/GlobeScene.tsx';
import { GlobeMapLayer, mapWork } from './globe/MapLayer.tsx';
import { loop } from './loop.ts';
import { scaled } from './math.ts';
import { place, turn } from './place.ts';
import { CampfireScene } from './scenes/CampfireScene.tsx';
import { EncounterScene } from './scenes/EncounterScene.tsx';
import { GardenScene } from './scenes/GardenScene.tsx';
import { GlowupScene } from './scenes/GlowupScene.tsx';
import { MatchScene } from './scenes/MatchScene.tsx';
import { PhotoScene } from './scenes/PhotoScene.tsx';
import { ShowcaseScene } from './scenes/ShowcaseScene.tsx';
import { TitleScene } from './scenes/TitleScene.tsx';
import { useMeter } from './use-quality.ts';

function StageSet({ scene }: { scene: StageScene }) {
  switch (scene.kind) {
    case 'title':
      return <TitleScene scene={scene} />;
    case 'globe':
      return <GlobeScene scene={scene} />;
    case 'encounter':
      return <EncounterScene scene={scene} />;
    case 'showcase':
      return <ShowcaseScene scene={scene} />;
    case 'glowup':
      return <GlowupScene scene={scene} />;
    case 'match':
      return <MatchScene scene={scene} />;
    case 'campfire':
      return <CampfireScene scene={scene} />;
    case 'garden':
      return <GardenScene scene={scene} />;
    case 'photo':
      return <PhotoScene scene={scene} />;
    default:
      return null;
  }
}

/** Calls that mean the same in every set. The sets themselves answer to the rest. */
function answer(cue: StageCue): void {
  switch (cue.cue) {
    case 'shake':
      rig.shake(cue.strength);
      break;
    case 'confetti': {
      const { scale } = cameraNow;
      const [target, distance] = [scaled(rig.shot.target, scale), rig.shot.distance * scale];
      burst({ recipe: CONFETTI, at: [target[0], target[1] - distance * 0.28, target[2]], height: distance * 0.24 });
      break;
    }
    case 'trick':
      castMember(cue.key)?.actor()?.trick(cue.trick);
      break;
    case 'clip':
      castMember(cue.key)?.actor()?.once(cue.clip);
      break;
    case 'hearts':
      castMember(cue.key)?.actor()?.hearts();
      break;
  }
}

/** Runs only while somebody can see the stage; scene changes go on so that the next set is ready. */
const everyFrame = ({ dt }: { dt: number }): void => {
  if (!Number.isFinite(dt)) return;
  director.step(dt * 1000);
  if (!director.store.getState().covered) loop.run(dt);
};

/** Nothing is on its way that would make the best phone stutter. */
const undisturbed = (): boolean => director.complete() && !mapWork.busy;

export function Root() {
  const scene = useStore(director.store, (state) => state.scene);
  const visit = useStore(director.store, (state) => state.visit);
  const covered = useStore(director.store, (state) => state.covered);
  const away = useStore(director.store, (state) => state.away);
  const open = useStore(director.store, (state) => state.phase === 'open');
  // the two sets with the most in them show what the phone can do
  useMeter(open && !covered && !away && (scene.kind === 'globe' || scene.kind === 'garden'), undisturbed);
  const camera = useRef<ViroCamera>(null);
  const [fov, setFov] = useState(cameraNow.fov);

  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        const shot = rig.step(dt);
        const scale = scaleFor(shot.distance);
        cameraNow.scale = scale;
        scaleWorlds(scale);
        const pose = poseOf(
          { ...shot, target: scaled(shot.target, scale), distance: shot.distance * scale },
          cameraNow.screen,
          director.store.getState().margins,
        );
        cameraNow.position = pose.position;
        cameraNow.rotation = pose.rotation;
        place(camera, pose.position);
        turn(camera, pose.rotation);
        if (Math.abs(cameraNow.fov - pose.fov) > 0.05) {
          cameraNow.fov = pose.fov;
          setFov(pose.fov);
        }
      }),
    [],
  );
  useEffect(() => director.onCue(answer), []);

  return (
    <ViroScene>
      <ViroGameLoop onUpdate={everyFrame} />
      <ViroCamera ref={camera} active fieldOfView={fov} />
      {away ? null : <GlobeMapLayer visible={!covered && scene.kind === 'globe'} />}
      {away ? null : (
        <ViroNode key={visit} visible={!covered}>
          <StageSet scene={scene} />
          <Effects />
        </ViroNode>
      )}
    </ViroScene>
  );
}
