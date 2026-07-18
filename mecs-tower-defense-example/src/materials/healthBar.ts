import { Discard, Fn, If, mix, output, step, uv, vec2, vec3 } from 'three/tsl';
import { SpriteNodeMaterial } from 'three/webgpu';
import { createSpriteAttributeConfig } from './attributeLogic';
import { maxOrangeGuys } from '../init/createInstancedMeshes';

const maxCount = maxOrangeGuys;

const attributeConfig = createSpriteAttributeConfig({
  position: 'vec3',
  health: 'float',
}, maxCount);

const { attributes } = attributeConfig;

const borderThickness = .1;
const healthBar = new SpriteNodeMaterial();

healthBar.scaleNode = vec2(3, .5);
const aspectRatio = .5 / 3;

const x = uv().x.mul(1 + 2*borderThickness*aspectRatio).sub(borderThickness * aspectRatio).toVar();
const healthyAmount = step(attributes.health, x).oneMinus();
const healthColor = mix(vec3(1, 0, 0), vec3(0, 1, 0), attributes.health);
const border =
  step(uv().x, 1-borderThickness * aspectRatio).sub(step(uv().x, borderThickness * aspectRatio))
  .mul(
    step(uv().y, 1-borderThickness).sub(step(uv().y, borderThickness))
  ).oneMinus()
;
// const output = healthColor.mul(healthyAmount).mul(border).toVar();

healthBar.colorNode = healthColor.mul(healthyAmount);

healthBar.positionNode = attributes.position;

healthBar.outputNode = Fn(() => {
  // discard if full health
  If(attributes.health.greaterThan(.999), Fn(() => {
    Discard();
  }));

  return mix(output, vec3(1), border);
})();

export default {
  attributeConfig,
  material: healthBar,
};


