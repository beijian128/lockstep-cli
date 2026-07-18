import { GLTF } from 'three/examples/jsm/Addons.js';
import { Points } from 'three/webgpu';
import initDependencyGraph from '../initDependencyGraph';

export const waypointPositions: [number, number, number][] = [];

export default async function readWaypointPositionsFromGltf() {
  const gltf: GLTF = await initDependencyGraph.getNode('fetchGltf')!.awaitData();

  gltf.scene.traverse((child) => {
    if (child.name === 'Waypoints') {
      const points = child as Points;
      const pos = points.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        waypointPositions.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      }
    }
  });

  return true;
}
