import { cameraPosition, dot, float, Fn, normalWorld, positionWorld } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { createAttributeConfig } from './attributeLogic';


const fresnel = Fn(([fresnelPower]: [number | ReturnType<typeof float>]) => {
  const viewDirection = positionWorld.sub( cameraPosition ).normalize();
  return dot(viewDirection, normalWorld).add(1).pow(fresnelPower);
});

const attributeConfig = createAttributeConfig({
  sphereColor: ['vec3', true],
});

const { attributes } = attributeConfig;


const debugSphere = new MeshBasicNodeMaterial({ color: '#f8eb3e', alphaHash: true });

debugSphere.colorNode = attributes.sphereColor;
debugSphere.opacityNode = fresnel(10).mul(.5);

export default {
  attributeConfig,
  material: debugSphere,
};
