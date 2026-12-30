/** globalThis.__view(): what stands on the stage in this very picture. A film can say itself whether something jumps. Only in bundles with EXPO_PUBLIC_HARNESS=1. */
import { cameraNow } from '../stage/camera/now.ts';
import { director } from '../stage/director.ts';

function view() {
  const { scene, phase } = director.store.getState();
  const { position, rotation, scale } = cameraNow;
  return { scene: scene.kind, phase, position, rotation, scale };
}
export type StageView = ReturnType<typeof view>;

declare global {
  var __view: typeof view | undefined;
}

export function installView(): void {
  globalThis.__view = view;
}
