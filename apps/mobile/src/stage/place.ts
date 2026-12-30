/** Moves nodes of the engine from the frame loop, past React. Commands that change nothing are not sent. */
import { ViroGameLoopUtils } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import type { V3 } from './math.ts';

type NodeRef = RefObject<unknown>;
interface Sent {
  position?: V3;
  rotation?: V3;
  scale?: V3;
}
const sent = new WeakMap<object, Sent>();

const same = (a: V3 | undefined, b: V3, slack: number): boolean =>
  a !== undefined && Math.abs(a[0] - b[0]) < slack && Math.abs(a[1] - b[1]) < slack && Math.abs(a[2] - b[2]) < slack;
/** Share of a size that nobody notices. The world, seen from far away, is as small as a grain: there a fixed number would be all of it. */
const SLACK = 0.0004;

function send(
  ref: NodeRef,
  what: keyof Sent,
  value: V3,
  slack: number,
  command: (ref: never, value: V3) => void,
): void {
  const node = ref.current as object | null;
  if (!node) return;
  let last = sent.get(node);
  if (!last) {
    last = {};
    sent.set(node, last);
  }
  if (same(last[what], value, slack)) return;
  last[what] = value;
  command(ref as never, value);
}

export const place = (ref: NodeRef, position: V3): void =>
  send(ref, 'position', position, 0.0004, ViroGameLoopUtils.setPosition);
/** Degrees. */
export const turn = (ref: NodeRef, rotation: V3): void =>
  send(ref, 'rotation', rotation, 0.02, ViroGameLoopUtils.setRotation);
export const size = (ref: NodeRef, scale: V3): void =>
  send(ref, 'scale', scale, SLACK * Math.min(1, Math.max(...scale)), ViroGameLoopUtils.setScale);
