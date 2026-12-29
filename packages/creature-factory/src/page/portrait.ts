import * as THREE from 'three';
import type { LoadedModel } from './model.ts';
import type { Studio } from './studio.ts';

export interface Shot {
  size: number;
  clip?: string;
  /** Seconds inside the clip. */
  at?: number;
  /** Expression, when it should not be the one of the clip. */
  face?: string;
  /** Turn of the model in degrees. */
  yaw?: number;
  pitch?: number;
  /** Space around the model for jumps, 1 = just enough for the standing model. */
  room?: number;
  /** Only the face. */
  close?: boolean;
}

/** Where the open eyes and the mouth are after the model has taken its pose. */
function faceBox(model: LoadedModel): THREE.Box3 {
  const box = new THREE.Box3();
  model.root.updateMatrixWorld(true);
  model.root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !/^face\d*-/.test(node.name) || node.scale.x < 0.5) return;
    box.union(new THREE.Box3().setFromObject(node, true));
  });
  return box;
}

/** Looks at the middle of the model from far enough away that it fills the picture. */
export function photograph({ renderer, scene, camera }: Studio, model: LoadedModel, shot: Shot): HTMLCanvasElement {
  const { size, clip, at = 0, face, yaw = 0, pitch = 8, room = 1 } = shot;
  renderer.setSize(size, size, false);
  model.pose(clip, at, face);
  scene.add(model.root);
  model.root.rotation.y = (yaw * Math.PI) / 180;
  const { min, max } = model.info.bounds;
  const wide = Math.max(max[0], -min[0], (max[2] - min[2]) / 2) * 2;
  // jumps need the room above
  const half = (Math.max(max[1] - min[1], wide * 0.94) / 2 + 0.07) * room;
  const middle = (max[1] + min[1]) / 2 + (half * (room - 1)) / room;
  const distance = half / Math.tan((camera.fov * Math.PI) / 360) + wide * 0.3;
  const up = (pitch * Math.PI) / 180;
  camera.position.set(0, middle + Math.sin(up) * distance, Math.cos(up) * distance);
  camera.lookAt(0, middle, 0);
  const eyes = shot.close ? faceBox(model) : undefined;
  if (eyes && !eyes.isEmpty()) {
    const centre = eyes.getCenter(new THREE.Vector3());
    const extent = eyes.getSize(new THREE.Vector3());
    const near = Math.max(extent.x, extent.y) / Math.tan((camera.fov * Math.PI) / 360) + extent.z / 2;
    camera.position.set(centre.x, centre.y + Math.sin(up) * near, centre.z + Math.cos(up) * near);
    camera.lookAt(centre);
  }
  renderer.render(scene, camera);
  model.root.removeFromParent();
  return renderer.domElement;
}

const MARGIN = 0.035;

/** Cuts the empty border away: every sticker fills its place in the album and stands on the same line. */
export function cropped(drawn: HTMLCanvasElement, size: number): HTMLCanvasElement {
  const { width, height } = drawn;
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  const c = copy.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  c.drawImage(drawn, 0, 0);
  const { data } = c.getImageData(0, 0, width, height);
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 12) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  if (right <= left) return out;
  const inside = size * (1 - 2 * MARGIN);
  const scale = Math.min(inside / (right - left), inside / (bottom - top));
  const [w, h] = [(right - left) * scale, (bottom - top) * scale];
  const picture = out.getContext('2d') as CanvasRenderingContext2D;
  picture.imageSmoothingQuality = 'high';
  picture.drawImage(copy, left, top, right - left, bottom - top, (size - w) / 2, size * (1 - MARGIN) - h, w, h);
  return out;
}

/**
 * Who might that be? The outline of a portrait filled with silver-blue Mist: light from above, soft at the
 * edge, a faint idea of the forms inside, but neither colours nor a face.
 */
export function silhouette(portrait: HTMLCanvasElement): HTMLCanvasElement {
  const size = portrait.width;
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return { canvas, c: canvas.getContext('2d') as CanvasRenderingContext2D };
  };
  const shape = layer();
  shape.c.drawImage(portrait, 0, 0);
  // glass and gel become part of the outline as well
  for (let i = 0; i < 3; i++) shape.c.drawImage(portrait, 0, 0);
  shape.c.globalCompositeOperation = 'source-in';
  const mist = shape.c.createLinearGradient(0, 0, 0, size);
  mist.addColorStop(0.05, '#e9f2fb');
  mist.addColorStop(0.5, '#bfd2e8');
  mist.addColorStop(1, '#93aecd');
  shape.c.fillStyle = mist;
  shape.c.fillRect(0, 0, size, size);

  const { canvas, c } = layer();
  // a breath of Mist around the figure
  c.filter = `blur(${size * 0.03}px)`;
  c.globalAlpha = 0.55;
  c.drawImage(shape.canvas, 0, 0);
  c.filter = `blur(${size * 0.004}px)`;
  c.globalAlpha = 1;
  c.drawImage(shape.canvas, 0, 0);
  // the forms inside, far too soft to be recognised
  c.globalCompositeOperation = 'source-atop';
  c.filter = `grayscale(1) contrast(.7) brightness(1.15) blur(${size * 0.035}px)`;
  c.globalAlpha = 0.22;
  c.drawImage(portrait, 0, 0);
  // light along the upper edge
  const rim = layer();
  rim.c.fillStyle = '#ffffff';
  rim.c.fillRect(0, 0, size, size);
  rim.c.globalCompositeOperation = 'destination-out';
  rim.c.filter = `blur(${size * 0.012}px)`;
  rim.c.drawImage(shape.canvas, size * 0.006, size * 0.014);
  c.filter = 'none';
  c.globalAlpha = 0.75;
  c.drawImage(rim.canvas, 0, 0);
  return canvas;
}
