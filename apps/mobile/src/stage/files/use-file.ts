/** The address under which the 3D engine may load a model: see unpack.ts. */
import { useEffect, useRef, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { copyOut } from './copy-out.ts';
import { createUnpacker } from './unpack.ts';

const unpacker = createUnpacker(copyOut);

export interface EngineFile {
  /** null as long as it is on its way. */
  source: AssetSource | null;
  /** Belongs to the view as its key: after another copy the address is the same, and the engine would not load again. */
  round: number;
  /** The engine could not read it. false: there is nothing that could be tried again. */
  again(): boolean;
}

export function useFile(source: AssetSource, onFail: () => void): EngineFile {
  const [round, setRound] = useState(0);
  const [, look] = useState(0);
  const failed = useRef(onFail);
  useEffect(() => {
    failed.current = onFail;
  });
  const file = unpacker.now(source);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another round needs another copy
  useEffect(() => {
    if (file) return;
    let wanted = true;
    unpacker.unpack(source).then(
      () => wanted && look((n) => n + 1),
      () => wanted && failed.current(),
    );
    return () => {
      wanted = false;
    };
  }, [source, file, round]);
  return {
    source: file,
    round,
    again() {
      if (round > 0 || !unpacker.forget(source)) return false;
      setRound(1);
      return true;
    },
  };
}
