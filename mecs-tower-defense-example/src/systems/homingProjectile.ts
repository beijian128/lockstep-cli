import { Vec3 } from '@perplexdotgg/bounce';
import Entity from '../entities/Entity';
import timingSystem from './timing';
import createSpark from '../entities/createSpark';

const projectileSpeed = 50;
const hitDistance = 0.5;

const tempPosition = Vec3.create();
const tempVelocity = Vec3.create();

function update() {
  for (const projectileEntity of Entity.queries().homingProjectile) {
    const travelDistanceThisFrame = projectileSpeed * timingSystem.timingInfo.scaledDeltaS;
    const target = projectileEntity.homingProjectile.currentTargetEntity;

    if (target) {
      projectileEntity.homingProjectile.direction.subtractVectors(target.transform!.position, projectileEntity.transform!.position);
      const remainingDistance = projectileEntity.homingProjectile.direction.length() - hitDistance;
      projectileEntity.homingProjectile.direction.normalize();

      // did we hit the target?
      if (travelDistanceThisFrame >= remainingDistance) {
        for (let i = 0; i < 40; i++) {
          // spawn some sparks
          tempPosition
            .subtractVectors(projectileEntity.transform!.position, target.transform!.position)
            .normalize();

          tempVelocity
            .copy(tempPosition);

          tempVelocity.x += Math.random() * .75 - 0.375;
          tempVelocity.y += Math.random() * .75; // bias upwards
          tempVelocity.z += Math.random() * .75 - 0.375;

          tempVelocity.normalize().scale(150 + Math.random() * 100);

          tempPosition.addVector(target.transform!.position);

          createSpark({
            position: tempPosition,
            velocity: tempVelocity,
            acceleration: [0, -20, 0],
          });
        }

        target.applyDamage(projectileEntity.homingProjectile.damage);

        projectileEntity.destroy();
        continue;
      }


    } else {
      projectileEntity.homingProjectile.fadeTimeRemainingS -= timingSystem.timingInfo.scaledDeltaS;
      if (projectileEntity.homingProjectile.fadeTimeRemainingS <= 0) {
        projectileEntity.destroy();
        continue;
      }

      const fadeProgress = projectileEntity.homingProjectile.fadeTimeRemainingS / 0.1;
      projectileEntity.transform!.scale.set([fadeProgress, fadeProgress, fadeProgress]);
    }

    // move towards the target
    projectileEntity.transform!.position.x += projectileEntity.homingProjectile.direction.x * travelDistanceThisFrame;
    projectileEntity.transform!.position.y += projectileEntity.homingProjectile.direction.y * travelDistanceThisFrame;
    projectileEntity.transform!.position.z += projectileEntity.homingProjectile.direction.z * travelDistanceThisFrame;
    projectileEntity.transform!.hasChangedThisFrame = true;
  }
}

const homingProjectileSystem = {
  update,
};

export default homingProjectileSystem;
