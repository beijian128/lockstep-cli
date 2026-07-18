import { GLTF } from 'three/examples/jsm/Addons.js';
import { BufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { turretBasePositions, turretBaseScales, turretOrientations, turretPositions } from '../entities/createTurret';
import initDependencyGraph from '../initDependencyGraph';
import theGoodGuys from '../materials/theGoodGuys';
import { geometryMap } from './createProceduralGeometry';

export default async function readDataFromGltf() {
  const gltf: GLTF = await initDependencyGraph.getNode('fetchGltf')!.awaitData();

  let turretIndex = 0;

  gltf.scene.traverse((child) => {
    if (child instanceof Mesh) {
      geometryMap.set(child.name, child.geometry as BufferGeometry);

      if (child.name === 'TurretEye') {
        const material = child.material as MeshStandardNodeMaterial;
        theGoodGuys.material.map = material.map!;
        theGoodGuys.material.emissiveMap = material.emissiveMap!;
      } else if (child.name.startsWith('TurretBase')) {
        turretBasePositions.push([
          child.position.x,
          child.position.y,
          child.position.z,
        ]);
        turretBaseScales.push([
          child.scale.x,
          child.scale.y,
          child.scale.z,
        ]);
      } else if (child.name.startsWith('Turret')) {
        turretPositions.push([
          child.position.x,
          child.position.y,
          child.position.z,
        ]);
        turretOrientations.push([
          child.quaternion.x,
          child.quaternion.y,
          child.quaternion.z,
          child.quaternion.w,
        ]);
        turretIndex++;
      }

    }
  });

  return geometryMap;
}
