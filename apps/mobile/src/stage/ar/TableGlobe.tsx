/**
 * The own neighbourhood as a snow globe on the kitchen table, with the real streets in it. No people and no creatures are in there: they
 * would be dots. One small warm light says where we are, so that a child finds its own street.
 */
import type { GlobeMap } from '@game/globe';
import { heightAt } from '@game/globe';
import { ViroNode, ViroOmniLight, ViroQuad, ViroSphere } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { useGame } from '../../state/index.ts';
import { feel } from '../../ui/index.ts';
import { SoftShadow } from '../actors/Body.tsx';
import { director } from '../director.ts';
import { burst } from '../effects/Effects.tsx';
import { MIST_PUFF, SNOW } from '../effects/recipes.ts';
import { SnowGlobe, useGlass } from '../globe/Around.tsx';
import { mapWork, Piece, useShownMap } from '../globe/MapLayer.tsx';
import { useMap } from '../globe/use-map.ts';
import { glassOf } from '../globe/view.ts';
import { playerSpot } from '../globe/Walkers.tsx';
import { ISLAND } from '../globe/work.ts';
import { LAMPS } from '../look/groups.ts';
import { engineName, materialInUse, paint } from '../look/materials.ts';
import { roomLightOf } from '../look/moods.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { size } from '../place.ts';
import { themeOf } from '../scenes/colours.ts';
import { createSpring } from '../spring.ts';
import { useCalm } from '../use-quality.ts';
import { room, roomStore } from './room.ts';

/** Metres on the table: from the middle of the glass to its edge, and from the table to that middle. */
export const GLASS = 0.2;
export const MIDDLE = 0.62 * GLASS;
/** The wooden foot is a little wider than the glass, and so is the dark below it. */
const FOOT = 0.48;
/** Milliseconds of building in every frame. While the curtain is closed nobody sees a stutter. */
const SLICE_MS = 3;
const HURRY_MS = 14;
/** Whoever drums on the glass gets one cloud of snow after the other, and not ten at once. */
const SNOW_EVERY_S = 0.7;
const ORIGIN: V3 = [0, 0, 0];

/**
 * The layer of the stage that builds the map otherwise is not here. This one begins while the phone still looks for a table, and the curtain
 * waits until there is something to see.
 */
export function TableMap() {
  useShownMap(useMap());
  const near = useStore(mapWork.store, (state) => state.near);
  useEffect(() => (near ? undefined : director.loading(true, 'map')), [near]);
  useEffect(
    () => loop.onFrame(() => mapWork.step(director.store.getState().phase === 'open' ? SLICE_MS : HURRY_MS)),
    [],
  );
  return null;
}

export function TableGlobe() {
  const map = useMap();
  const accent = useGame((state) => themeOf(state.player?.realm).accent);
  const near = useStore(mapWork.store, (state) => state.near);
  const pieces = useStore(mapWork.store, (state) => state.pieces);
  const key = useStore(mapWork.store, (state) => state.key);
  const dark = useStore(roomStore, (view) => roomLightOf(view.light, 'normal') === 'dim');
  const glass = useGlass(dark);
  const [land, setLand] = useState(false);
  const whole = useGrowing(near && land);
  const globe = useRef<ViroNode>(null);
  // the windows of a bright room are paler than those of an evening
  useEffect(() => paint('lamp', 'stage_lamp', [dark ? 1 : 0.6, 0, 0, 0]), [dark]);

  const small = GLASS / glassOf(map.radiusM);
  return (
    <>
      <ViroNode ref={whole} scale={[HIDDEN, HIDDEN, HIDDEN]}>
        {/* also where the phone draws no shadow of the sun, or the globe floats over the table */}
        <SoftShadow width={FOOT * 1.55} strength={1} />
        <ViroNode position={[0, MIDDLE, 0]}>
          {/* as a prop, because `size` in place.ts leaves out steps that are as small as this number */}
          <ViroNode scale={[small, small, small]}>
            <SnowGlobe
              radiusM={map.radiusM}
              accent={accent}
              look={glass}
              air="none"
              globe={globe}
              passed={0}
              room={null}
              table={false}
              always
            >
              {null}
            </SnowGlobe>
            {pieces.map((piece) => (
              <Piece
                key={`${key}-${piece.id}`}
                piece={piece}
                visible
                {...(piece.id === ISLAND ? { onReady: () => setLand(true) } : {})}
              />
            ))}
          </ViroNode>
          <Here map={map} small={small} />
        </ViroNode>
      </ViroNode>
      <Glass />
    </>
  );
}

/** So small that nobody sees it, and still something that an engine can draw. */
const HIDDEN = 0.001;
/** A puff of Mist, and it grows out of the table. */
function useGrowing(ready: boolean) {
  const node = useRef<ViroNode>(null);
  const calm = useCalm();
  useEffect(() => {
    if (!ready) return;
    burst({ recipe: MIST_PUFF, at: ORIGIN, height: 0.3 });
    const spring = createSpring(90, calm ? 19 : 11, HIDDEN);
    spring.pull(1);
    return loop.onFrame(({ dt }) => {
      if (spring.quiet) return;
      const now = Math.max(HIDDEN, spring.step(dt));
      size(node, [now, now, now]);
    });
  }, [ready, calm]);
  return node;
}

/** A finger on the glass: it snows for three seconds. Nothing else ever happens here. */
function Glass() {
  useEffect(() => materialInUse('touch'), []);
  const last = useRef(Number.NEGATIVE_INFINITY);
  return (
    <ViroSphere
      position={[0, MIDDLE, 0]}
      radius={GLASS * 1.04}
      widthSegmentCount={16}
      heightSegmentCount={12}
      materials={[engineName('touch')]}
      shadowCastingBitMask={0}
      lightReceivingBitMask={0}
      onClick={() => {
        const { time } = loop.frame;
        if (time - last.current < SNOW_EVERY_S) return;
        last.current = time;
        room.touched();
        feel.open();
        burst({ recipe: SNOW, at: ORIGIN, height: 0.3 });
      }}
    />
  );
}

/**
 * Our own place: a little light over the roofs, and its glow on the street. It says nothing else, and nobody else has one. By day a glow alone
 * is lost between red roofs, so the flame has an edge.
 */
function Here({ map, small }: { map: GlobeMap; small: number }) {
  const [{ x, z }] = useState(playerSpot);
  const calm = useCalm();
  const node = useRef<ViroNode>(null);
  const ready = useSprites(['glow', 'dot']);
  const halo = ready && spriteMaterial('glow', '#ff9d42', 'shine');
  const rim = ready && spriteMaterial('dot', '#d9540f', 'cover');
  const core = ready && spriteMaterial('dot', '#fff1b8', 'cover');
  useEffect(() => {
    if (calm) return;
    return loop.onFrame(({ time }) => {
      const breath = 1 + 0.14 * Math.sin(time * 2.1);
      size(node, [breath, breath, breath]);
    });
  }, [calm]);
  const at: V3 = [x * small, heightAt(map, { x, y: -z }) * small, z * small];
  const flat = { shadowCastingBitMask: 0, ignoreEventHandling: true, transformBehaviors: ['billboard'] };
  return (
    <ViroNode position={at}>
      <ViroOmniLight
        position={[0, 0.012, 0]}
        color="#ffa552"
        intensity={0.0006}
        attenuationStartDistance={0.01}
        attenuationEndDistance={0.05}
        influenceBitMask={LAMPS}
      />
      <ViroNode position={[0, 0.009, 0]}>
        <ViroNode ref={node}>
          {halo ? (
            <ViroQuad {...flat} width={0.045} height={0.045} opacity={0.8} materials={[halo]} renderingOrder={6} />
          ) : null}
        </ViroNode>
        {rim ? <ViroQuad {...flat} width={0.018} height={0.018} materials={[rim]} renderingOrder={7} /> : null}
        {core ? <ViroQuad {...flat} width={0.011} height={0.011} materials={[core]} renderingOrder={8} /> : null}
      </ViroNode>
    </ViroNode>
  );
}
