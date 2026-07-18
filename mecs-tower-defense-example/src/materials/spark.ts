import { Discard, float, Fn, If, length, mix, uv, vec3, vec4 } from 'three/tsl';
import { Node, SpriteNodeMaterial } from 'three/webgpu';
import { createSpriteAttributeConfig } from './attributeLogic';
import uniforms from './uniforms';

// it never reached more than 8k in testing, but left a bunch of buffer to be safe
const maxCount = 12000;

const attributeConfig = createSpriteAttributeConfig({
  startPosition: 'vec3',
  startVelocity: 'vec3',
  acceleration: 'vec3',
  spawnTimeS: 'float',
}, maxCount);

const { attributes } = attributeConfig;

export const maxLifetimeS = 1.3;

// const decay = Fn(([current, target, rate, deltaS]: [TslNumber, TslNumber, TslNumber, TslNumber]) => {
//   return target.add(current.sub(target).mul(float(-1).mul(rate).mul(deltaS).exp()));
// });

const integralOfDecay = Fn(([start, target, elapsedS, rate]: [Node, Node, TslNumber, TslNumber]) => {
  return target.mul(elapsedS).add(
    start.sub(target).mul(
      float(1).sub(
        float(-1).mul(rate).mul(elapsedS).exp()
      ).div(rate)
    )
  );
});

const spark = new SpriteNodeMaterial({ sizeAttenuation: true });

const elapsedSinceSpawnS = uniforms.pausableScaledNowS.sub(attributes.spawnTimeS);

const decayRate = 16;

// const currentVelocity = integralOfDecay(attributes.startVelocity.add(attributes.acceleration.mul(elapsedSinceSpawnS)), 0, elapsedSinceSpawnS, decayRate);
const currentVelocity = integralOfDecay(attributes.startVelocity, 0, elapsedSinceSpawnS, decayRate);

spark.positionNode = attributes.startPosition
  .add(
    currentVelocity.mul(elapsedSinceSpawnS)
  )
  // technically this should be part of the integral above, but this looked cooler
  .add(
    attributes.acceleration.mul(elapsedSinceSpawnS).mul(elapsedSinceSpawnS)
  );

spark.scaleNode = float(maxLifetimeS).sub(elapsedSinceSpawnS).mul(.4/maxLifetimeS).max(0);

spark.outputNode = Fn(() => {
  If(length(uv().sub(.5)).greaterThanEqual(.4), () => {
    Discard();
  });

  // starts out very bright and ends at dark red
  return vec4( mix(vec3(1, .5, .1).mul(80), vec3(.5, 0, 0), elapsedSinceSpawnS.add(.4).mul(1/maxLifetimeS).max(0)), 1);
})();

export default {
  attributeConfig,
  material: spark,
};
