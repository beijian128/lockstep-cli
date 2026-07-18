import { cameraPosition, float, materialColor, mix, normalLocal, normalWorld, output, positionWorld, smoothstep, step, vec3 } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { createAttributeConfig } from './attributeLogic';


const attributeConfig = createAttributeConfig({
  brightenAmount: 'float',
  normalizedRecentDamage: 'float',
});

const { attributes } = attributeConfig;

const fresnel = normalWorld.dot(cameraPosition.sub(positionWorld).normalize());

// the palette textures (diffuse and emissive) are added later, once the gltf is loaded, in /src/init/readDataFromGltf.ts
const theGoodGuys = new MeshStandardNodeMaterial({ emissive: 0xffffff, emissiveIntensity: 0 });
theGoodGuys.colorNode = materialColor.mul(attributes.brightenAmount.mul(.8).add(1)).mul(fresnel.pow(.8).oneMinus().mul(.6).oneMinus());
const fakeAoDirection = vec3(-1, -1, 1).normalize();
const fakeAoAmount = normalLocal.dot(fakeAoDirection).clamp(0, 1).mul(attributes.brightenAmount).mul(-.2);
const fakeAoColor = vec3(.8, .5, .1);


theGoodGuys.outputNode = mix(
  // output mixed with fake ambient occlusion. we do this to make the facial features pop when in complete shadow
  // note that only the orange guys have attributes.brightenAmount set to non-zero
  mix(output, fakeAoColor, fakeAoAmount),
  // red when a little damage is taken, white when a lot
  mix(vec3(1, 0, 0), vec3(1, 1, 1), smoothstep(.3, .7, attributes.normalizedRecentDamage)),
  smoothstep(0, .8, attributes.normalizedRecentDamage).mul(fresnel.pow2()),
);

theGoodGuys.envNode = float(0.25).sub(.2).mul(step(.1, attributes.brightenAmount));

export default {
  attributeConfig,
  material: theGoodGuys,
};
