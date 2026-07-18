import {
  createClass,
  LazyReferenceType,
  ChildType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { ConstraintOptions } from "../ConstraintOptions";
import { Vec3 } from "../../math/Vec3";
import { Mat3 } from "../../math/Mat3";
import type { World } from "../../world";
import { Body, BodyType } from "../../physics/Body";

const pointConstraintComponentProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  options: ChildType(ConstraintOptions, {
    positionBaumgarte: 0.8,
    velocityBaumgarte: 1.0,
    strength: 1.0,
  }),
  momentArmA: ChildType(Vec3, undefined, true),
  momentArmB: ChildType(Vec3, undefined, true),
  effectiveMass: ChildType(Mat3, undefined, true),
  effectiveInverseInertiaA: ChildType(Mat3, undefined, true),
  effectiveInverseInertiaB: ChildType(Mat3, undefined, true),
  totalLambda: ChildType(Vec3, undefined, true),
});

export class PointConstraintComponent extends createClass<PointConstraintComponent>()(pointConstraintComponentProps) {
  declare world: World;

  deactivate(): void {
    this.effectiveMass.zero();
    this.totalLambda.zero();
  }

  isActive(): boolean {
    // TODO: should probably just track using an isActive flag
    return !this.effectiveMass.isExactlyZero();
  }

  applyDirectImpulse(impulse: Vec3): void {
    if (impulse.isExactlyZero()) {
      return;
    }

    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    if (bodyA.type === BodyType.dynamic) {
      bodyA.linearVelocity.subScaledVector(impulse, bodyA.inverseMass);
      bodyA.angularVelocity.subRotatedVector(impulse, this.effectiveInverseInertiaA);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.linearVelocity.addScaledVector(impulse, bodyB.inverseMass);
      bodyB.angularVelocity.addRotatedVector(impulse, this.effectiveInverseInertiaB);
    }
  }

  setup(localMomentArmA: Vec3, localMomentArmB: Vec3): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    rotateLocalToWorldA.fromQuat(bodyA!.orientation);
    rotateLocalToWorldB.fromQuat(bodyB!.orientation);

    // calculate the moment arms in world space
    this.momentArmA.transformVectorFromMat3(localMomentArmA, rotateLocalToWorldA);
    this.momentArmB.transformVectorFromMat3(localMomentArmB, rotateLocalToWorldB);

    // calculate the effective mass
    let totalInverseMass = 0;

    inverseEffectiveMass.zero();

    if (bodyA.type === BodyType.dynamic) {
      totalInverseMass += bodyA.inverseMass;

      bodyA.computeInverseInertiaTensor(inverseInertia);
      crossMatrix.asSkewSymmetricMatrix(this.momentArmA);
      this.effectiveInverseInertiaA.multiplyMatrices(inverseInertia, crossMatrix);
      tempMatrix.multiplyMatrices(crossMatrix, inverseInertia);
      tempMatrix.multiplyMat3RightTransposed(crossMatrix);
      inverseEffectiveMass.addMatrices(inverseEffectiveMass, tempMatrix);
    }

    if (bodyB.type === BodyType.dynamic) {
      totalInverseMass += bodyB.inverseMass;

      bodyB.computeInverseInertiaTensor(inverseInertia);
      crossMatrix.asSkewSymmetricMatrix(this.momentArmB);
      this.effectiveInverseInertiaB.multiplyMatrices(inverseInertia, crossMatrix);
      tempMatrix.multiplyMatrices(crossMatrix, inverseInertia);
      tempMatrix.multiplyMat3RightTransposed(crossMatrix);
      inverseEffectiveMass.addMatrices(inverseEffectiveMass, tempMatrix);
    }

    // add the inverse mass

    totalInverseMassMatrix.identity();
    totalInverseMassMatrix.multiplyMatrixByScalar(totalInverseMassMatrix, totalInverseMass);
    inverseEffectiveMass.addMatrices(inverseEffectiveMass, totalInverseMassMatrix);

    const isValid = this.effectiveMass.invertMat3(inverseEffectiveMass);
    if (isValid === null) {
      this.deactivate();
    }
    this.effectiveMass.multiplyByScalar(this.options.strength);
  }

  warmStart(warmStartImpulseRatio: number): void {
    this.totalLambda.scale(warmStartImpulseRatio);
    this.applyDirectImpulse(this.totalLambda);
  }

  solveVelocity(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // compute the partial lambda for current velocity
    bodyA.computePointVelocity(pointVelocityA, this.momentArmA);
    bodyB.computePointVelocity(pointVelocityB, this.momentArmB);
    lambda.subtractVectors(pointVelocityA, pointVelocityB);
    lambda.scale(this.options.velocityBaumgarte);
    lambda.transformVectorFromMat3(lambda, this.effectiveMass);

    // accumulate the lambda
    this.totalLambda.addVector(lambda);

    // apply the lambda
    this.applyDirectImpulse(lambda);
  }

  solvePosition(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    separation.subtractVectors(bodyB.computedCenterOfMassPosition, bodyA.computedCenterOfMassPosition);
    separation.addVector(this.momentArmB);
    separation.subtractVector(this.momentArmA);

    // case: no separation
    if (separation.isNearZero(1e-18)) {
      return;
    }

    // case: separation

    lambda.scaleVector(separation, -this.options.positionBaumgarte);
    lambda.transformVectorFromMat3(lambda, this.effectiveMass);

    if (bodyA.type === BodyType.dynamic) {
      bodyA.computedCenterOfMassPosition.subScaledVector(lambda, bodyA.inverseMass);
      bodyA.subRotationPositionImpulse(lambda, this.effectiveInverseInertiaA);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.computedCenterOfMassPosition.addScaledVector(lambda, bodyB.inverseMass);
      bodyB.addRotationPositionImpulse(lambda, this.effectiveInverseInertiaB);
    }
  }
}

const rotateLocalToWorldA = /*@__PURE__*/ Mat3.create();
const rotateLocalToWorldB = /*@__PURE__*/ Mat3.create();
const inverseEffectiveMass = /*@__PURE__*/ Mat3.create();
const inverseInertia = /*@__PURE__*/ Mat3.create();
const crossMatrix = /*@__PURE__*/ Mat3.create();
const tempMatrix = /*@__PURE__*/ Mat3.create();
const totalInverseMassMatrix = /*@__PURE__*/ Mat3.create();
const pointVelocityA = /*@__PURE__*/ Vec3.create();
const pointVelocityB = /*@__PURE__*/ Vec3.create();
const separation = /*@__PURE__*/ Vec3.create();
const lambda = /*@__PURE__*/ Vec3.create();
