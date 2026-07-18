import timingSystem from './timing';

import debugSphere from '../materials/debugSphere';
import homingProjectile from '../materials/homingProjectile';
import laserBeam from '../materials/laserBeam';
import terrain from '../materials/terrain';
import theGoodGuys from '../materials/theGoodGuys';
import uniforms from '../materials/uniforms';
import debris from '../materials/debris';

export const materials = {
  debugSphere,
  debris,
  homingProjectile,
  laserBeam,
  terrain,
  // used by orange guys and turrets, uses the UVs from the models in the GLTF
  theGoodGuys,
} as const;

function update() {
  uniforms.pausableScaledNowS.value = timingSystem.timingInfo.pausableScaledNowS;
}

const materialsSystem = {
  update,
  materials,
};

export default materialsSystem;
