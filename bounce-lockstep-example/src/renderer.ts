import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { Body } from '@perplexdotgg/bounce';

export function initRenderer(canvas: HTMLElement) {
  const pixelRatio = Math.min(window.devicePixelRatio, 1);
  const renderer = new WebGLRenderer({
    canvas,
    powerPreference: 'high-performance',
    antialias: true,
    alpha: true,
    precision: 'highp',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();

  const camera = new PerspectiveCamera(75, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 8, 12);

  return { renderer, scene, camera };
}

export function initLights(scene: Scene): void {
  const ambient = new AmbientLight(0xaaccff, 0.4);
  scene.add(ambient);

  const dir = new DirectionalLight(0xffeeaa, 1.3);
  dir.castShadow = true;
  dir.shadow.radius = 2;
  dir.shadow.bias = 0.0001;
  dir.shadow.camera.near = 0.1;
  dir.shadow.camera.far = 200;
  dir.shadow.camera.left = -30;
  dir.shadow.camera.right = 30;
  dir.shadow.camera.top = 30;
  dir.shadow.camera.bottom = -30;
  dir.shadow.mapSize.width = 2048;
  dir.shadow.mapSize.height = 2048;
  dir.position.set(10, 15, 10);
  scene.add(dir);
}

export function initGroundMesh(scene: Scene, groundBody: Body): Mesh {
  const mesh = new Mesh(
    new BoxGeometry(30, 1, 30),
    new MeshLambertMaterial({ color: 0xddff99 }),
  );
  mesh.position.set(
    groundBody.position.x,
    groundBody.position.y,
    groundBody.position.z,
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
