import { mix, mx_noise_float, normalWorld, oneMinus, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';

const terrain = new MeshStandardNodeMaterial({
  color: 'rgb(100, 57, 19)',
  metalness: .2,

  dithering: true,
});

const soilColor1 = vec3(100, 57, 19).div(255);
const soilColor2 = vec3(100, 57, 19).div(444);
const noise1 = mx_noise_float(positionWorld.mul(vec3(.2, 1, .2))).mul(.05).add(.2);
const noise2 = mx_noise_float(positionWorld.mul(9)).mul(.4).add(.5);
const noise3 = mx_noise_float(positionWorld.mul(vec3(14, 3, 14))).mul(2).add(.5);
const soilNoise = noise1.add(noise2).add(noise3);
const soilColor = mix(soilColor1, soilColor2, soilNoise);
const grassColor1 = vec3(80, 125, 44).div(255);
const grassColor2 = vec3(150, 125, 66).div(3000);
const grassNoise = noise1.mul(4).mul(noise2);
const grassColor = mix(grassColor1, grassColor2, grassNoise);
const grassness = smoothstep(0.01, 1, normalWorld.y.pow(1.6));
const finalColor = mix(soilColor, grassColor, grassness);
terrain.colorNode = finalColor.sub(smoothstep(-6, -11, positionWorld.y).mul(noise1.mul(.5)));
terrain.roughnessNode = oneMinus(grassness.mul(.2).add(.4))
  .mul(mix(soilNoise, grassNoise, grassness).remap(-1, 1, 0, 3))
  // wetness effect near the water level
  .sub(smoothstep(-1, -7, positionWorld.y).mul(noise1.mul(3.5)));

export default {
  // attributeConfig,
  material: terrain,
};
