import { WaterMesh } from 'three/examples/jsm/objects/WaterMesh.js';
import { Color, PlaneGeometry, RepeatWrapping, Texture, Vector3 } from 'three/webgpu';
import initDependencyGraph from '../initDependencyGraph';
import { scene } from '../systems/render';

let waterMesh: WaterMesh;

export function getWaterMesh() {
  return waterMesh;
}

export default async function createWaterMesh() {
  const waterNormals: Texture = await initDependencyGraph.getNode('fetchWaterNormalsTexture')!.awaitData();
  waterNormals.wrapS = waterNormals.wrapT = RepeatWrapping;

  const waterGeometry = new PlaneGeometry( 5000, 5000 );
  waterMesh = new WaterMesh(
    waterGeometry,
    {
      waterNormals,
      sunDirection: new Vector3().set(-43.7, 13.6, -4.1).normalize(),
      sunColor: new Color('#e3dab9'),
      waterColor: new Color('#c2f7fd'),
      distortionScale: 3,
    }
  );

  // just a number from blender, this is just above where the triangles of the terrain end
  waterMesh.position.y = -9.74166;
  waterMesh.rotation.x = - Math.PI / 2;
  waterMesh.castShadow = false;
  waterMesh.receiveShadow = true;

  waterMesh.material.fog = false;

  scene.add(waterMesh);

  return waterMesh;
}

