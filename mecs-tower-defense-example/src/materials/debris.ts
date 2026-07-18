import { cameraPosition, Discard, float, Fn, If, mix, mx_noise_float, normalWorld, output, positionGeometry, positionWorld, vec3 } from 'three/tsl';
import { Color, MeshStandardNodeMaterial } from 'three/webgpu';
import { createAttributeConfig } from './attributeLogic';
import uniforms from './uniforms';


const attributeConfig = createAttributeConfig({
  isOrange: 'float',
  removalTimeS: 'float',
  // brightenAmount: 'float',
  // normalizedRecentDamage: 'float',
});

const { attributes } = attributeConfig;

// the palette textures (diffuse and emissive) are added later, once the gltf is loaded, in /src/init/readDataFromGltf.ts
const debris = new MeshStandardNodeMaterial();

const fresnel = normalWorld.dot(cameraPosition.sub(positionWorld).normalize());

// these match the color from the diffuse texture
const orange = new Color('#d67c32');
const lessOrange = new Color('#f3cb97');
const orangeColor = vec3(orange.r, orange.g, orange.b);
const lessOrangeColor = vec3(lessOrange.r, lessOrange.g, lessOrange.b);
debris.colorNode = mix(
  lessOrangeColor,
  orangeColor,
  attributes.isOrange,
).mul(2.6).mul(fresnel.pow(.8).oneMinus().mul(.6).oneMinus());

const fadeNoise = mx_noise_float(positionGeometry.mul(2)).add(1.0).mul(0.5);
const remainingTime = attributes.removalTimeS.sub(uniforms.pausableScaledNowS);

// to match theGoodGuys
const fakeAoDirection = vec3(-1, -1, 1).normalize();
const fakeAoAmount = normalWorld.dot(fakeAoDirection).clamp(0, 1).mul(-.4);
const fakeAoColor = vec3(.8, .5, .1);


debris.outputNode = Fn(() => {
  If(remainingTime.lessThan(fadeNoise), Fn(() => {
    Discard();
  }));

  return mix(output, fakeAoColor, fakeAoAmount);
})();

debris.envNode = float(0.05);

export default {
  attributeConfig,
  material: debris,
};
