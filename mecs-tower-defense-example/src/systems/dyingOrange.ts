import { Body, Vec3 } from '@perplexdotgg/bounce';
import { createDebrisBall, debrisBallRadius } from '../entities/createDebrisBall';
import Entity from '../entities/Entity';
import timingSystem from './timing';
import createSpark from '../entities/createSpark';

function update() {
  for (const [dyingOrangeGuyComponent, orangeGuyEntity] of Entity.componentsWithEntities().dyingOrangeGuy) {
    if (timingSystem.timingInfo.pausableScaledNowS >= dyingOrangeGuyComponent.explodeAtS) {
      createDebrisBalls(orangeGuyEntity);
      createSparks(orangeGuyEntity);
      orangeGuyEntity.destroy();
    }
  }
}

const dyingOrangeGuySystem = {
  update,
};

export default dyingOrangeGuySystem;


const forward = Vec3.create();
const upDirection = Vec3.create();
const leftDirection = Vec3.create();
const centerOfFace = Vec3.create();
const backOfHead = Vec3.create();
const point = Vec3.create();

const radiusWithMargin = debrisBallRadius * 1.05;

function createDebrisBalls(orangeGuyEntity: Entity) {
  forward.x = 0;
  forward.y = 0;
  forward.z = 1;
  forward.transformByQuat(orangeGuyEntity.transform!.orientation);

  upDirection.x = 0;
  upDirection.y = 1;
  upDirection.z = 0;
  upDirection.transformByQuat(orangeGuyEntity.transform!.orientation);
  leftDirection.crossVectors(forward, upDirection);

  const body = orangeGuyEntity.physics!.body!;

  // center of head
  createDebrisBall({
    isOrange: true,
    transform: {
      // note that this will _copy_ body.position, not use the same vector
      position: body.position,
    },
    physics: {
      // @ts-ignore
      body: {
        linearVelocity: body.linearVelocity,
      },
    }
  });

  centerOfFace.copy(forward).scale(radiusWithMargin * 2);
  backOfHead.copy(forward).scale(-radiusWithMargin * 2);

  for (let i = 0; i < 3; i++) {
    const cosAngleMultiplier = Math.cos((i / 3) * Math.PI * 2) * radiusWithMargin;
    const sinAngleMultiplier = Math.sin((i / 3) * Math.PI * 2) * radiusWithMargin;
    point.x = centerOfFace.x + leftDirection.x * cosAngleMultiplier + upDirection.x * sinAngleMultiplier;
    point.y = centerOfFace.y + leftDirection.y * cosAngleMultiplier + upDirection.y * sinAngleMultiplier;
    point.z = centerOfFace.z + leftDirection.z * cosAngleMultiplier + upDirection.z * sinAngleMultiplier;

    // front of face
    createDebrisBallAtRelativePosition(body, point, true);


    point.x = backOfHead.x + leftDirection.x * cosAngleMultiplier + upDirection.x * sinAngleMultiplier;
    point.y = backOfHead.y + leftDirection.y * cosAngleMultiplier + upDirection.y * sinAngleMultiplier;
    point.z = backOfHead.z + leftDirection.z * cosAngleMultiplier + upDirection.z * sinAngleMultiplier;

    // back of head
    createDebrisBallAtRelativePosition(body, point);
  }

  for (let i = 0; i < 5; i++) {
    const cosAngleMultiplier = Math.cos((i / 5) * Math.PI * 2) * radiusWithMargin;
    const sinAngleMultiplier = Math.sin((i / 5) * Math.PI * 2) * radiusWithMargin;
    point.x = leftDirection.x * cosAngleMultiplier + upDirection.x * sinAngleMultiplier;
    point.y = leftDirection.y * cosAngleMultiplier + upDirection.y * sinAngleMultiplier;
    point.z = leftDirection.z * cosAngleMultiplier + upDirection.z * sinAngleMultiplier;

    // around the top and sides of the head
    createDebrisBallAtRelativePosition(body, point);
  }

}

const velocityFromExplosion = Vec3.create();
const velocityFromBody = Vec3.create();

// note that this mutates the relativePosition parameter
function createDebrisBallAtRelativePosition(body: Body, relativePosition: Vec3, isOrange?: boolean) {
  // we probably don't need this level of fidelity here, but this takes into account the body's angular velocity for more realistic debris ejection
  body.computePointVelocity(velocityFromBody, relativePosition);

  velocityFromExplosion
    .copy(relativePosition)
    .scale(2)
    .addVector(velocityFromBody);

  // make relative to world
  relativePosition.addVector(body.position);

  createDebrisBall({
    isOrange,
    transform: {
      position: relativePosition,
    },
    physics: {
      // @ts-ignore
      body: {
        linearVelocity: velocityFromExplosion,
      },
    }
  });
}

const tempPosition = Vec3.create();
const tempVelocity = Vec3.create();

function createSparks(orangeGuyEntity: Entity) {
  for (let i = 0; i < 100; i++) {
    tempPosition.x = Math.random() * 2 - 1;
    tempPosition.y = Math.random() * 2 - 1;
    tempPosition.z = Math.random() * 2 - 1;
    tempPosition.normalize();

    tempVelocity
      .copy(tempPosition)

    tempVelocity.x += Math.random() * .75 - 0.375;
    tempVelocity.y += Math.random() * .75; // bias upwards
    tempVelocity.z += Math.random() * .75 - 0.375;

    tempVelocity.normalize().scale(40 + Math.random() * 60);
    tempVelocity.y += 50; // more upwards bias

    tempPosition.addVector(orangeGuyEntity.transform!.position);

    createSpark({
      position: tempPosition,
      velocity: tempVelocity,
      acceleration: [0, -10, 0],
    });
  }

}
