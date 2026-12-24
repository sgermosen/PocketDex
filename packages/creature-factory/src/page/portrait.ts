import type { LoadedModel } from './model.ts';
import type { Studio } from './studio.ts';

export interface Shot {
  size: number;
  clip?: string;
  /** Seconds inside the clip. */
  at?: number;
  /** Turn of the model in degrees. */
  yaw?: number;
  pitch?: number;
}

/** Looks at the middle of the model from far enough away that it fills the picture. */
export function photograph({ renderer, scene, camera }: Studio, model: LoadedModel, shot: Shot): HTMLCanvasElement {
  const { size, clip, at = 0, yaw = 0, pitch = 8 } = shot;
  renderer.setSize(size, size, false);
  model.pose(clip, at);
  scene.add(model.root);
  model.root.rotation.y = (yaw * Math.PI) / 180;
  const { min, max } = model.info.bounds;
  const wide = Math.max(max[0], -min[0], (max[2] - min[2]) / 2) * 2;
  const middle = (max[1] + min[1]) / 2;
  const half = Math.max(max[1] - min[1], wide * 0.94) / 2 + 0.07;
  const distance = half / Math.tan((camera.fov * Math.PI) / 360) + wide * 0.3;
  const up = (pitch * Math.PI) / 180;
  camera.position.set(0, middle + Math.sin(up) * distance, Math.cos(up) * distance);
  camera.lookAt(0, middle, 0);
  renderer.render(scene, camera);
  model.root.removeFromParent();
  return renderer.domElement;
}
