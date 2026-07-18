import { Vec3 } from '@perplexdotgg/bounce';
import { InputType } from 'monomorph';
import timingSystem from '../systems/timing';
import Entity from './Entity';
import { maxLifetimeS } from '../materials/spark';

const tempVec3 = Vec3.create();

export default function createSpark(options: {
  position: InputType<Vec3>,
  velocity?: InputType<Vec3>,
  acceleration?: InputType<Vec3>,
}) {
  const spark = Entity.create({
    threeSprite: {
      key: 'spark',
    },
    timedDestruction: {
      removalTimeS: timingSystem.timingInfo.pausableScaledNowS + maxLifetimeS,
    },
  });

  tempVec3.reset(options.position);
  spark.threeSprite!.setMaterialAttribute('spark', 'startPosition', [tempVec3.x, tempVec3.y, tempVec3.z]);

  tempVec3.reset(options.velocity);
  spark.threeSprite!.setMaterialAttribute('spark', 'startVelocity', [tempVec3.x + (Math.random() - .5) * 4, tempVec3.y, tempVec3.z + (Math.random() - .5) * 4]);

  tempVec3.reset(options.acceleration);
  spark.threeSprite!.setMaterialAttribute('spark', 'acceleration', [tempVec3.x, tempVec3.y, tempVec3.z]);

  spark.threeSprite!.setMaterialAttribute('spark', 'spawnTimeS', timingSystem.timingInfo.pausableScaledNowS);

  return spark;
}
