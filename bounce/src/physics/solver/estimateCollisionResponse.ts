import { createClass, ChildType, props } from "monomorph";
import { ContactManifold } from "../manifold/ContactManifold";
import { Vec3 } from "../../math/Vec3";
import { BodyType } from "../Body";
import { Mat3 } from "../../math/Mat3";

const estimateCollisionResponseResultProps = props({
  deltaLinearVelocityA: Vec3,
  deltaAngularVelocityA: Vec3,
  deltaLinearVelocityB: Vec3,
  deltaAngularVelocityB: Vec3,
});

export class EstimateCollisionResponseResult extends createClass<EstimateCollisionResponseResult>()(
  estimateCollisionResponseResultProps
) {}

export function estimateCollisionResponse(
  result: EstimateCollisionResponseResult,
  manifold: ContactManifold,
  timeStepSizeSeconds: number
) {
  result.reset();
  const damping = 0.9;
  const penetrationResolution = 0.4;
  const bodyA = manifold.bodyA!;
  const bodyB = manifold.bodyB!;

  for (let index = 0; index < manifold.numContacts; index++) {
    manifold.getContactPointA(worldContactPointA, index);
    worldContactPointA.addVector(manifold.baseTranslation);

    manifold.getContactPointB(worldContactPointB, index);
    worldContactPointB.addVector(manifold.baseTranslation);

    combinedWorldContactPoint.averageOfVectors(worldContactPointA, worldContactPointB);
    worldMomentArmA.subtractVectors(combinedWorldContactPoint, bodyA.computedCenterOfMassPosition);
    worldMomentArmB.subtractVectors(combinedWorldContactPoint, bodyB.computedCenterOfMassPosition);

    bodyA.computeVelocityOfPointRelativeToCenterOfMass(contactVelocityA, worldMomentArmA);
    bodyB.computeVelocityOfPointRelativeToCenterOfMass(contactVelocityB, worldMomentArmB);
    contactVelocityAB.subtractVectors(contactVelocityB, contactVelocityA);

    // get the velocity along the contact normal
    const normalSpeed = contactVelocityAB.dot(manifold.worldSpaceNormal);
    const deltaSpeed =
      -normalSpeed * damping - (Math.min(manifold.penetrationDepth, 0) * penetrationResolution) / timeStepSizeSeconds;

    // don't apply impulses if separating
    if (deltaSpeed < 0) {
      return;
    }

    centerOfMassA.copy(bodyA.computedCenterOfMassPosition);
    centerOfMassB.copy(bodyB.computedCenterOfMassPosition);

    jacobianA.crossVectors(worldMomentArmA, manifold.worldSpaceNormal);
    jacobianB.crossVectors(worldMomentArmB, manifold.worldSpaceNormal);

    // compute inverse effective mass
    const direction = manifold.worldSpaceNormal;
    bodyA.computeInverseInertiaTensor(inverseInertiaA);
    bodyB.computeInverseInertiaTensor(inverseInertiaB);
    const inverseMassA = bodyA.inverseMass;
    const inverseMassB = bodyB.inverseMass;

    // #v-ifdef DEV
    // assert that the direction is normalized within some tolerance
    if (direction.isNormalized(1e-5) === false) {
      throw new Error(`expected normalized direction, got ${direction} instead`);
    }
    // #v-endif

    // zero out the linear jacobians (to handle static bodies)
    mR1PlusUxAxis.zero();
    mR2xAxis.zero();

    // if not a static body, calculate the linear jacobians
    if (bodyA.type !== BodyType.static) {
      mR1PlusUxAxis.crossVectors(worldMomentArmA, direction);
    }

    if (bodyB.type !== BodyType.static) {
      mR2xAxis.crossVectors(worldMomentArmB, direction);
    }

    // the inverse effective mass is K = J * M^-1 * J_T
    let inverseEffectiveMass = 0;

    if (bodyA.type === BodyType.dynamic) {
      mInvI1_R1PlusUxAxis.transformVectorFromMat3(mR1PlusUxAxis, inverseInertiaA);
      inverseEffectiveMass += inverseMassA + mInvI1_R1PlusUxAxis.dot(mR1PlusUxAxis);
    }

    if (bodyB.type === BodyType.dynamic) {
      mInvI2_R2xAxis.transformVectorFromMat3(mR2xAxis, inverseInertiaB);
      inverseEffectiveMass += inverseMassB + mInvI2_R2xAxis.dot(mR2xAxis);
    }

    // Impulse P = M dv
    let impulseMagnitude = deltaSpeed / inverseEffectiveMass;

    // Calculate the world space impulse to apply
    impulse.scaleVector(manifold.worldSpaceNormal, impulseMagnitude);

    const deltaLambda = impulseMagnitude;

    if (bodyA.type === BodyType.dynamic) {
      result.deltaLinearVelocityA.addScaledToVector(bodyA.linearVelocity, direction, -deltaLambda * inverseMassA);
      result.deltaAngularVelocityA.addScaledToVector(bodyA.angularVelocity, mInvI1_R1PlusUxAxis, -deltaLambda);
    }

    if (bodyB.type === BodyType.dynamic) {
      result.deltaLinearVelocityA.addScaledToVector(bodyB.linearVelocity, direction, +deltaLambda * inverseMassB);
      result.deltaAngularVelocityB.addScaledToVector(bodyB.angularVelocity, mInvI2_R2xAxis, +deltaLambda);
    }
  }
}

const worldContactPointA = /*@__PURE__*/ Vec3.create();
const worldContactPointB = /*@__PURE__*/ Vec3.create();
const combinedWorldContactPoint = /*@__PURE__*/ Vec3.create();
const worldMomentArmA = /*@__PURE__*/ Vec3.create();
const worldMomentArmB = /*@__PURE__*/ Vec3.create();
const contactVelocityA = /*@__PURE__*/ Vec3.create();
const contactVelocityB = /*@__PURE__*/ Vec3.create();
const contactVelocityAB = /*@__PURE__*/ Vec3.create();
const centerOfMassA = /*@__PURE__*/ Vec3.create();
const centerOfMassB = /*@__PURE__*/ Vec3.create();
const jacobianA = /*@__PURE__*/ Vec3.create();
const jacobianB = /*@__PURE__*/ Vec3.create();
const impulse = /*@__PURE__*/ Vec3.create();
const mR1PlusUxAxis = /*@__PURE__*/ Vec3.create();
const mR2xAxis = /*@__PURE__*/ Vec3.create();
const mInvI1_R1PlusUxAxis = /*@__PURE__*/ Vec3.create();
const mInvI2_R2xAxis = /*@__PURE__*/ Vec3.create();
const inverseInertiaA = /*@__PURE__*/ Mat3.create();
const inverseInertiaB = /*@__PURE__*/ Mat3.create();
