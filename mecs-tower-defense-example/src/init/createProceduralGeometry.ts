import { BufferGeometry, CylinderGeometry, IcosahedronGeometry, PlaneGeometry } from 'three/webgpu';

export const geometryMap = new Map<string, BufferGeometry>();

export default async function createProceduralGeometry() {
  // we rotate so that we can use .lookAt to point the laser without math skillz
  geometryMap.set('laserBeam', (new CylinderGeometry(.6, 1, 1, 8, 1, true).rotateX(Math.PI / 2)));

  // used for projectiles and for the debugging spheres
  geometryMap.set('sphere', new IcosahedronGeometry(1, 3));

  // used for debris balls, which are smaller so less detail is needed, and less detail also shows the rotation better
  geometryMap.set('debrisSphere', new IcosahedronGeometry(1, 1));

  geometryMap.set('healthBar', new PlaneGeometry(3, .5, 1, 1));

  return geometryMap;
}
