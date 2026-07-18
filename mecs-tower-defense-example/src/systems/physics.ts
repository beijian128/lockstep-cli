import { createBitFlags, World } from '@perplexdotgg/bounce';
import Entity from '../entities/Entity';
import timingSystem from './timing';

export const physicsBodyToEntityMap: (Entity | null)[] = [];

export const physicsWorld = new World({
  // we'll lower the quality significantly since we only use dynamic objects for debris/vfx
  solveVelocityIterations: 3,
});

export const collisionFlags = createBitFlags(['Collidable', 'TurretTarget'] as const);

function update() {
  physicsWorld.takeOneStep(timingSystem.timingInfo.scaledDeltaS);

  // move entities that have dynamic physics bodies to match the physics simulation results
  for (const body of physicsWorld.dynamicBodies) {
    const entity = physicsBodyToEntityMap[body.poolIndex];
    if (entity) {
      if (body.position.y < -13) {
        entity.destroy();
        continue;
      }
      if (entity.hasComponent('transform')) {
        entity.transform!.position.copy(body.position);
        entity.transform!.orientation.copy(body.orientation);
        entity.transform!.hasChangedThisFrame = true;
      }
    }
  }
}

const physicsSystem = {
  update,
  physicsWorld,
};

export default physicsSystem;
