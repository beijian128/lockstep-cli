import { Color, MeshBasicMaterial } from 'three/webgpu';

const laserBeam = new MeshBasicMaterial({ color: new Color('#da85fb').multiplyScalar(10) });

export default {
  material: laserBeam,
};
