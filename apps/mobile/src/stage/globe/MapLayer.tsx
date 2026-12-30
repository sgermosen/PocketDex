/**
 * The map itself: island, streets, houses and lit windows. It stays in the engine while other scenes are shown, because coming
 * back from an encounter must not take longer than a blink.
 */
import type { PropSpec } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { emptyGlobeMap } from '@game/globe';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { AssetSource } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { Model } from '../actors/Model.tsx';
import { rig } from '../camera/rig.ts';
import { TRUE_M, useWorldNode } from '../camera/world.ts';
import { director } from '../director.ts';
import { loop } from '../loop.ts';
import { realmOf, themeOf } from '../scenes/colours.ts';
import { useRising } from './rising.ts';
import type { MapPiece } from './work.ts';
import { createMapWork, ISLAND } from './work.ts';

export const mapWork = createMapWork({
  write: (name, bytes) => services.assets.temporary(name, bytes),
  discard: (name, keep) => services.assets.discard(name, keep),
  now: () => performance.now(),
});

/** Time for building per frame. While the curtain is closed nobody sees a stutter. */
const SLICE_MS = 3;
const HURRY_MS = 14;
/** Seen from outside the globe shows its little world, and nobody waits for the streets yet. */
const hurries = (seen: boolean): boolean => {
  const { phase, scene } = director.store.getState();
  if (mapWork.store.getState().near) return false;
  return !seen || phase !== 'open' || (scene.kind === 'globe' && scene.view === 'follow');
};
/** Behind the fog nothing has to be drawn, and what nobody has come near to is not even loaded. */
const SEEN_M = 330;
const LOAD_M = 380;
const NO_PROPS: readonly PropSpec[] = [];

let meadow: GlobeMap | null = null;
/** Map of the player, or the invented meadow until a grown-up has placed the globe. One object: places are remembered for it. */
export function useMap(): GlobeMap {
  const map = useWorld((state) => state.map);
  if (map) return map;
  meadow ??= emptyGlobeMap();
  return meadow;
}

interface PieceProps {
  piece: MapPiece;
  visible: boolean;
  unseen?: boolean;
  onReady?: () => void;
}
/** In true metres around the middle of the globe. The old version stays until the new one can be seen. */
export function Piece({ piece, visible, unseen = false, onReady }: PieceProps) {
  const [shown, setShown] = useState<AssetSource | null>(null);
  const uriOf = (file: AssetSource): string => (typeof file === 'number' ? String(file) : file.uri);
  const files = shown && uriOf(shown) !== uriOf(piece.file) ? [shown, piece.file] : [piece.file];
  return (
    <ViroNode visible={visible}>
      {files.map((file) => (
        <Model
          key={uriOf(file)}
          source={file}
          material={piece.glow ? 'lamp' : 'world'}
          shadow={!piece.glow && piece.id !== ISLAND}
          waits={false}
          unseen={unseen}
          onReady={() => {
            if (file !== piece.file) return;
            setShown(file);
            onReady?.();
          }}
        />
      ))}
    </ViroNode>
  );
}

/** Puts this map on the table of whoever builds it, in the dress of the globe of today. */
export function useShownMap(map: GlobeMap): void {
  const realm = useGame((state) => state.player?.realm);
  const content = useGame((state) => state.content);
  // biome-ignore lint/correctness/useExhaustiveDependencies: new content may bring new colours and things
  useEffect(() => {
    const { pos } = useWorld.getState();
    mapWork.show({ map, theme: themeOf(realm), props: (realm && realmOf(realm)?.props) || NO_PROPS }, pos);
  }, [map, realm, content]);
}

export function GlobeMapLayer({ visible }: { visible: boolean }) {
  const [used, setUsed] = useState(visible);
  useEffect(() => {
    if (visible) setUsed(true);
  }, [visible]);
  return used ? <Layer visible={visible} /> : null;
}

function Layer({ visible }: { visible: boolean }) {
  const node = useWorldNode();
  const map = useMap();
  const pieces = useStore(mapWork.store, (state) => state.pieces);
  const key = useStore(mapWork.store, (state) => state.key);
  const [streets, standing] = useRising('streets');

  useShownMap(map);

  const [far, setFar] = useState('');
  const [loaded] = useState(() => new Set<string>());
  const latest = useRef({ pieces, visible });
  useEffect(() => {
    latest.current = { pieces, visible };
  });
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ time }) => {
      const { pieces: all, visible: seen } = latest.current;
      mapWork.step(hurries(seen) ? HURRY_MS : SLICE_MS);
      if (time < next) return;
      next = time + 0.4;
      mapWork.walk(useWorld.getState().pos);
      if (!seen) return;
      const { target, distance } = rig.shot;
      const away = (piece: MapPiece): number =>
        distance > TRUE_M || piece.id === ISLAND ? 0 : Math.hypot(piece.x - target[0], piece.z - target[2]);
      for (const piece of all) if (away(piece) < LOAD_M) loaded.add(piece.id);
      setFar(
        all
          .filter((piece) => away(piece) > SEEN_M)
          .map((piece) => piece.id + (loaded.has(piece.id) ? '' : '?'))
          .join(),
      );
    });
  }, [loaded]);
  const [hidden, missing] = useMemo(() => {
    const ids = far.split(',');
    return [new Set(ids), new Set(ids.filter((id) => id.endsWith('?')).map((id) => id.slice(0, -1)))];
  }, [far]);

  return (
    <ViroNode ref={node} visible={visible}>
      <ViroNode ref={streets} visible={standing}>
        {pieces.map((piece) =>
          missing.has(piece.id) ? null : (
            <Piece
              key={`${key}-${piece.id}`}
              piece={piece}
              visible={!hidden.has(piece.id)}
              unseen={!visible || !standing}
            />
          ),
        )}
      </ViroNode>
    </ViroNode>
  );
}
