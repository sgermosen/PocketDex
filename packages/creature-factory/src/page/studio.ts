import * as THREE from 'three';

/**
 * Product-photography studio: a tiny procedural environment (soft boxes, black flags, coloured bounce), one
 * warm key light with a soft shadow and one cool rim. Portraits and the artists' preview share it.
 */
function environment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader:
          'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: /* glsl */ `
          varying vec3 d;
          void main(){
            vec3 n = normalize(d);
            vec3 top = vec3(.62,.66,.74), mid = vec3(.36,.34,.36), low = vec3(.5,.4,.35);
            vec3 c = n.y > 0. ? mix(mid, top, smoothstep(0., .9, n.y)) : mix(mid, low, smoothstep(0., .5, -n.y));
            gl_FragColor = vec4(c, 1.);
          }`,
      }),
    ),
  );
  const box = (at: number[], distance: number, w: number, h: number, color: string, power: number, roll = 0) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(at[0], at[1], at[2]).normalize().multiplyScalar(distance);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(roll);
    scene.add(mesh);
  };
  box([-0.62, 0.72, 0.62], 9, 7.4, 6.2, '#fff3e2', 7.5, 0.12); // key soft box
  box([0.95, 0.42, 0.42], 10, 2.2, 8.5, '#dfeaff', 3.4); // right strip
  box([0.75, 0.55, -0.85], 10, 6, 6, '#bcd4ff', 7); // cool rim, back right
  box([-0.95, 0.35, -0.75], 10, 3, 7, '#ffd9ef', 4); // pink kicker, back left
  box([0, 1, 0.05], 11, 7, 7, '#ffffff', 2.2); // top fill
  box([0.05, -0.9, 0.6], 11, 9, 5, '#ffcfa6', 0.9); // warm floor bounce
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.018);
  generator.dispose();
  return texture;
}

export interface Studio {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  key: THREE.DirectionalLight;
}

export function openStudio(): Studio {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.8;
  // the model is one unit high and stands on the ground
  const key = new THREE.DirectionalLight('#ffeed8', 2.5);
  key.position.set(-1.8, 3.2, 2.5);
  key.target.position.set(0, 0.5, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 8 });
  key.shadow.radius = 6;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.intensity = 0.7;
  const rim = new THREE.DirectionalLight('#b7d0ff', 1.8);
  rim.position.set(2.2, 1.8, -2.4);
  scene.add(key, key.target, rim, new THREE.HemisphereLight('#f3f4ff', '#e8b99a', 0.8));
  return { renderer, scene, camera: new THREE.PerspectiveCamera(22, 1, 0.05, 40), key };
}
