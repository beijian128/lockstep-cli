import { Sphere, Vec3 } from '@perplexdotgg/bounce';
import { createHomingProjectile } from '../entities/createHomingProjectile';
import Entity, { DamageResult } from '../entities/Entity';
import { collisionFlags, physicsBodyToEntityMap, physicsWorld } from './physics';
import timingSystem from './timing';
import { AttackType } from '../components/Turret';
import createSpark from '../entities/createSpark';
import { movementSpeed } from './waypointFollower';

// how often each turret can scan for targets, not really needed
// with the current number of turrets but useful if scaling up
const timeBetweenScansS = 0.1;
// for laser attacks
const laserDamagePerSecond = 10;
// while getting hit by laser beam, the target emits sparks
const timeBetweenSparkS = .04;
// for projectile attacks
const timeBetweenAttacksS = .2;
const projectileDamage = 3;

export const scanRadius = 13;
export const scanDistanceFromTurret = 8;


const scanSphere = Sphere.create({ radius: scanRadius });

// in addition to a time between scans per turret, there's a max number per frame across all turrets
let scansRemaining: number;

// visual only
let laserBeamRadius: number;

const tempEuler = Vec3.create();
const tempPosition = Vec3.create();
const tempVelocity = Vec3.create();
const tempVelocityJitter = Vec3.create();

// this function will get called whenever a turret entity is newly created, it places the scan location (scanCenter) in front of the turret
Entity.queries.turret.afterEntityAdded.addListener((entity) => {
  entity.transform!.orientation.intoEuler(tempEuler);
  const directionX = Math.sin(tempEuler.y);
  const directionZ = Math.cos(tempEuler.y);

  entity.turret!.scanCenter.reset([entity.transform!.position.x + scanDistanceFromTurret * directionX, entity.transform!.position.y, entity.transform!.position.z + scanDistanceFromTurret * directionZ]);
});

function update() {
  // each frame, we use up have a scan budget across all turrets. because scans have a cooldown and don't happen during attacks,
  // we will quickly cycle through all turrets over a few frames
  scansRemaining = 12;

  // a fast pulsation and a slow one
  laserBeamRadius = .15 + Math.sin(timingSystem.timingInfo.pausableScaledNowS * 35) * .025 + Math.sin(timingSystem.timingInfo.pausableScaledNowS * 10) * .05;


  tempVelocityJitter.x = Math.random() * 20 - 10;
  tempVelocityJitter.y = Math.random() * 40 + 20; // bias upwards, starting with a +40 average y velocity
  tempVelocityJitter.z = Math.random() * 20 - 10;

  for (const turretEntity of Entity.queries().turret) {
    const turretComponent = turretEntity.turret;

    // 1. if we don't have a target, scan for one every timeBetweenScansS
    // 2. if we have a target, try to shoot it repeatedly every timeBetweenAttacksS (for projectiles) or continuously (for laser)

    // no target, scan for another one if possible
    if (!turretComponent.currentTargetEntity?.alive) {
      turretComponent.scanCooldownS -= timingSystem.timingInfo.scaledDeltaS;
      if (turretComponent.scanCooldownS <= 0 && scansRemaining) {

        physicsWorld.intersectShape(
          // for each intersecting body
          (collisionResult) => {
            // get the entity that corresponds to the physics body
            const potentialTargetEntity = physicsBodyToEntityMap[collisionResult.bodyB!.poolIndex]!;
            turretComponent.setTargetIfBetter(potentialTargetEntity);

            // false so we keep iterating over all intersections
            return false;
          },
          scanSphere,
          { position: turretComponent.scanCenter },
          // only intersect if the body's belongsToGroups includes the collisionFlags.TurretTarget flag
          { collisionMask: collisionFlags.TurretTarget }
        );

        turretComponent.scanCooldownS = timeBetweenScansS;

        scansRemaining--;
      }
    }

    // we either found a target in the above check, or we had one already from before
    if (turretComponent.currentTargetEntity) {
      const currentTargetEntity = turretComponent.currentTargetEntity;
      const distanceSquared = turretEntity.transform!.position.squaredDistance(currentTargetEntity.transform!.position);

      // target is out of range
      if (distanceSquared > (turretComponent.attackRange * turretComponent.attackRange)) {
        turretComponent.laserBeamEntity!.hide();
        turretComponent.currentTargetEntity = null;
        continue;
      }

      turretEntity.transform.lookAt(currentTargetEntity.transform!.position);


      if (turretComponent.attackType === AttackType.Laser) {
        const laserBeamEntity = turretComponent.laserBeamEntity!;
        const damageResult = currentTargetEntity.applyDamage(timingSystem.timingInfo.scaledDeltaS * laserDamagePerSecond);

        if (damageResult !== DamageResult.SurvivedDamage) {
          turretComponent.laserBeamEntity!.hide();
          continue;
        }

        turretComponent.laserBeamEntity!.show();

        laserBeamEntity.transform!.position.copy(turretEntity.transform!.position).addVector(currentTargetEntity.transform!.position).scale(0.5);
        laserBeamEntity.transform!.hasChangedThisFrame = true;
        laserBeamEntity.transform!.scale.reset([laserBeamRadius, laserBeamRadius, Math.sqrt(distanceSquared)]);
        laserBeamEntity.transform!.lookAt(turretComponent.currentTargetEntity.transform!.position);
        laserBeamEntity.transform!.hasChangedThisFrame = true;

        turretComponent.attackCooldownS -= timingSystem.timingInfo.scaledDeltaS;
        if (turretComponent.attackCooldownS <= 0) {
          // spawn a spark

          tempPosition
            .subtractVectors(turretEntity.transform!.position, currentTargetEntity.transform!.position)
            .normalize();

          tempVelocity
            .copy(tempPosition).scale(200)
            .addScaledVector(currentTargetEntity.waypointFollower!.normalizedDirection, movementSpeed)
            .addVector(tempVelocityJitter);

          tempPosition.scale(.8).addVector(currentTargetEntity.transform!.position);

          createSpark({
            position: tempPosition,
            velocity: tempVelocity,
            acceleration: [0, -20, 0],
          });

          turretComponent.attackCooldownS = timeBetweenSparkS + ((Math.random() - 0.5) * timeBetweenSparkS * 0.5);
        }
      } else if (turretComponent.attackType === AttackType.HomingProjectile) {
        turretComponent.attackCooldownS -= timingSystem.timingInfo.scaledDeltaS;
        if (turretComponent.attackCooldownS <= 0) {
          // spawn a homing projectile aimed at the target

          createHomingProjectile({
            homingProjectile: {
              currentTargetEntity: turretComponent.currentTargetEntity,
              damage: projectileDamage,
            },
            transform: {
              position: turretEntity.transform!.position,
              scale: [.5, .5, .5],
            },
          });

          turretComponent.attackCooldownS = timeBetweenAttacksS;
        }
      }
    } else {
      turretComponent.laserBeamEntity!.hide();
    }

  }
}

const turretSystem = {
  update,
};

export default turretSystem;
