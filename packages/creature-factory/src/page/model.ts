import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ModelInfo } from '../export/creature.ts';

/** A finished file as it was exported: what the artist sees is what the phone gets. */
export interface LoadedModel {
  root: THREE.Group;
  info: ModelInfo;
  pose(clip: string | undefined, seconds: number): void;
  dispose(): void;
}

/** Translucent layers from back to front, like the engine on the phone sorts them. */
const ORDER: Record<string, number> = { clear: 1, decals: 2 };

export async function loadModel(bytes: ArrayBuffer): Promise<LoadedModel> {
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const root = gltf.scene;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const material = node.material as THREE.MeshStandardMaterial;
    node.frustumCulled = false;
    node.renderOrder = ORDER[node.name] ?? (material.transparent ? 3 : 0);
    node.castShadow = !material.transparent;
    node.receiveShadow = !material.transparent;
    // relief is written for the engine of the app, which reads the green channel the other way round
    material.normalScale.y *= -1;
    for (const texture of [material.map, material.normalMap]) if (texture) texture.anisotropy = 4;
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
  return {
    root,
    info: gltf.asset.extras as ModelInfo,
    pose(clip, seconds) {
      mixer.stopAllAction();
      const action = clip ? actions.get(clip) : undefined;
      if (action) {
        action.reset().play();
        mixer.setTime(Math.min(seconds, action.getClip().duration - 1e-3));
      }
      root.updateMatrixWorld(true);
    },
    dispose() {
      mixer.stopAllAction();
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        const material = node.material as THREE.MeshStandardMaterial;
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
        material.dispose();
      });
      root.removeFromParent();
    },
  };
}
