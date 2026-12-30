/** One GLB file on stage, painted with one material of the stage. The scene change waits until it is there. */
import { Viro3DObject } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { useMade } from '../files/made.ts';
import { useFile } from '../files/use-file.ts';
import { LIT, SUN } from '../look/groups.ts';
import type { MaterialName } from '../look/materials.ts';
import { comesLast, engineName, materialInUse } from '../look/materials.ts';

export interface ModelProps {
  source: AssetSource;
  /** Only for people who wonder what the stage is waiting for. */
  name?: string;
  material?: MaterialName;
  node?: RefObject<Viro3DObject | null>;
  /** First clip. Later ones are played by command, because a new prop would start it again. */
  clip?: string;
  /** Milliseconds that the clip pauses once, right after its beginning: lamps of the same kind should not nod in time. */
  late?: number;
  /** true: the clip stops in the pose that it has reached, and goes on from there later. */
  still?: boolean;
  shadow?: boolean;
  /** false: only the sun and the sky shine on it. A lamp over somebody else would only make a stain there. */
  lamps?: boolean;
  /** false: may arrive later, nobody has to wait for it behind the curtain. */
  waits?: boolean;
  /** It is prepared for another set: this one is complete without it. */
  unseen?: boolean;
  onReady?: () => void;
  onFail?: () => void;
}

/** The first pose of a clip has to be drawn before it pauses, otherwise the washing on a line would jump into it later. */
const FIRST_POSE_MS = 100;
/** The engine has a delay of its own, but it comes back before every round: a lamp would stop in the middle of its swing. */
function usePauseAtTheBeginning(ms: number): boolean {
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!ms) return;
    const stop = setTimeout(() => setWaiting(true), FIRST_POSE_MS);
    const goOn = setTimeout(() => setWaiting(false), FIRST_POSE_MS + ms);
    return () => {
      clearTimeout(stop);
      clearTimeout(goOn);
    };
  }, [ms]);
  return waiting;
}

export function Model({
  source,
  name = JSON.stringify(source),
  material = 'world',
  node,
  clip,
  late = 0,
  still = false,
  shadow = true,
  lamps = true,
  waits = true,
  unseen = false,
  onReady,
  onFail,
}: ModelProps) {
  const [loaded, setLoaded] = useState(false);
  const done = useRef<(() => void) | null>(null);
  const finished = useRef(false);
  useEffect(() => {
    // the engine remembers files: a second copy may be there before this effect runs
    if (!finished.current) done.current = director.loading(waits, name, unseen);
    return () => done.current?.();
  }, [waits, name, unseen]);
  const over = (tell: (() => void) | undefined): void => {
    finished.current = true;
    done.current?.();
    tell?.();
  };
  const file = useFile(source, () => over(onFail));
  useEffect(() => (loaded ? materialInUse(material) : undefined), [loaded, material]);
  const waiting = usePauseAtTheBeginning(loaded ? late : 0);
  // the engine starts a clip again when it gets a new object, even with the same content. Only `run` may change: it pauses and goes on
  const [playing] = useState(() => (clip ? { name: clip, loop: true } : undefined));
  const run = !still && !waiting;
  const animation = useMemo(() => playing && { ...playing, run }, [playing, run]);
  if (!file.source) return null;
  return (
    <Viro3DObject
      key={file.round}
      {...(node ? { ref: node } : {})}
      source={file.source as { uri: string }}
      type="GLB"
      shaderOverrides={[engineName(material)]}
      {...(animation ? { animation } : {})}
      lightReceivingBitMask={lamps ? LIT : SUN}
      shadowCastingBitMask={shadow ? SUN : 0}
      // the engine draws solid things first only when it knows that the others are not quite solid. A lamp that was drawn first would shine
      // through the roof in front of it
      opacity={comesLast(material) ? 0.98 : 1}
      ignoreEventHandling
      onLoadEnd={() => {
        setLoaded(true);
        over(onReady);
      }}
      onError={() => {
        if (!file.again()) over(onFail);
      }}
    />
  );
}

export interface MadeProps extends Omit<ModelProps, 'source'> {
  /** Stands for the content: see files/made.ts. */
  name: string;
  build(): Uint8Array;
}
/** Furniture that is modelled by code on the phone. */
export function Made({ name, build, ...model }: MadeProps) {
  const source = useMade(`${name}.glb`, build);
  return source ? <Model key={name} name={name} source={source} {...model} /> : null;
}
