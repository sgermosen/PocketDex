/** One GLB file on stage, painted with one material of the stage. The scene change waits until it is there. */
import { Viro3DObject } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { useMade } from '../files/made.ts';
import { LIT, SUN } from '../look/groups.ts';
import type { MaterialName } from '../look/materials.ts';
import { engineName, materialInUse, seeThrough } from '../look/materials.ts';

export interface ModelProps {
  source: AssetSource;
  material?: MaterialName;
  node?: RefObject<Viro3DObject | null>;
  /** First clip. Later ones are played by command, because a new prop would start it again. */
  clip?: string;
  shadow?: boolean;
  /** false: only the sun and the sky shine on it. A lamp over somebody else would only make a stain there. */
  lamps?: boolean;
  /** false: may arrive later, nobody has to wait for it behind the curtain. */
  waits?: boolean;
  onReady?: () => void;
  onFail?: () => void;
}
const LOOP = { run: true, loop: true } as const;

export function Model({
  source,
  material = 'world',
  node,
  clip,
  shadow = true,
  lamps = true,
  waits = true,
  onReady,
  onFail,
}: ModelProps) {
  const [loaded, setLoaded] = useState(false);
  const done = useRef<(() => void) | null>(null);
  const finished = useRef(false);
  const file = JSON.stringify(source);
  useEffect(() => {
    // the engine remembers files: a second copy may be there before this effect runs
    if (!finished.current) done.current = director.loading(waits, file);
    return () => done.current?.();
  }, [waits, file]);
  useEffect(() => (loaded ? materialInUse(material) : undefined), [loaded, material]);
  // the engine starts a clip again when it gets a new object, even with the same content
  const [animation] = useState(() => (clip ? { ...LOOP, name: clip } : undefined));
  return (
    <Viro3DObject
      {...(node ? { ref: node } : {})}
      source={source as { uri: string }}
      type="GLB"
      shaderOverrides={[engineName(material)]}
      {...(animation ? { animation } : {})}
      lightReceivingBitMask={lamps ? LIT : SUN}
      shadowCastingBitMask={shadow ? SUN : 0}
      // the engine draws solid things first only when it knows that the others are not quite solid
      opacity={seeThrough(material) ? 0.98 : 1}
      ignoreEventHandling
      onLoadEnd={() => {
        finished.current = true;
        done.current?.();
        setLoaded(true);
        onReady?.();
      }}
      onError={() => {
        finished.current = true;
        done.current?.();
        onFail?.();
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
  return source ? <Model key={name} source={source} {...model} /> : null;
}
