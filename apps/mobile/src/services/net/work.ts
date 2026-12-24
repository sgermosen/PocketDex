/** The small calculation that a phone without a system proof does before it registers. Makes mass registration expensive. */
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

export function zeroBits(hash: Uint8Array): number {
  let bits = 0;
  for (const byte of hash) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
}

/** Works in slices of a few milliseconds, so that the screen stays alive. */
export async function solveWork(
  challenge: string,
  difficulty: number,
  pause = () => new Promise<void>((r) => setTimeout(r, 0)),
): Promise<string> {
  let slice = Date.now();
  for (let i = 0; ; i++) {
    const answer = i.toString(36);
    if (zeroBits(sha256(utf8ToBytes(`${challenge}:${answer}`))) >= difficulty) return answer;
    if (i % 64 === 63 && Date.now() - slice > 10) {
      await pause();
      slice = Date.now();
    }
  }
}
