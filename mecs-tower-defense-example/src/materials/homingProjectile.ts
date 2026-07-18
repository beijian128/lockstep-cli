import { Color, MeshBasicMaterial } from 'three/webgpu';

const homingProjectile = new MeshBasicMaterial({ color: new Color('#e4ba14').multiplyScalar(30) });

export default {
  material: homingProjectile,
};
