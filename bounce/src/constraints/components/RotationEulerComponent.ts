import {
  createClass,
  LazyReferenceType,
  ChildType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { ConstraintOptions } from "../ConstraintOptions";
import { Mat3 } from "../../math/Mat3";
import { Vec3 } from "../../math/Vec3";
import { Body, BodyType } from "../../physics/Body";
import type { World } from "../../world";
import { Quat } from "../../math/Quat";

const rotationEulerComponentProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  options: ChildType(ConstraintOptions, {
    positionBaumgarte: 0.8,
    velocityBaumgarte: 1.0,
    strength: 1.0,
  }),
  mInvI1: ChildType(Mat3, undefined, true),
  mInvI2: ChildType(Mat3, undefined, true),
  effectiveMassRotationComponent: ChildType(Mat3, undefined, true),
  totalLambdaRotationComponent: ChildType(Vec3, undefined, true),
});

export class RotationEulerComponent extends createClass<RotationEulerComponent>()(rotationEulerComponentProps) {
  declare world: World;

  deactivate(): void {
    this.effectiveMassRotationComponent.zero();
    this.totalLambdaRotationComponent.zero();
  }

  isActive(): boolean {
    return !this.effectiveMassRotationComponent.isExactlyZero();
  }

  applyDirectImpulse(impulse: Vec3): void {
    if (impulse.isExactlyZero()) {
      return;
    }

    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    if (bodyA.type === BodyType.dynamic) {
      bodyA.angularVelocity.subRotatedVector(impulse, this.mInvI1);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.angularVelocity.addRotatedVector(impulse, this.mInvI2);
    }
  }

  setup(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    if (bodyA.type === BodyType.dynamic) {
      bodyA.computeInverseInertiaTensor(this.mInvI1);
    } else {
      this.mInvI1.zero();
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.computeInverseInertiaTensor(this.mInvI2);
    } else {
      this.mInvI2.zero();
    }

    this.effectiveMassRotationComponent.addMatrices(this.mInvI1, this.mInvI2);
    const isValid = this.effectiveMassRotationComponent.invertMat3(this.effectiveMassRotationComponent);
    if (isValid === null) {
      this.deactivate();
    }
    this.effectiveMassRotationComponent.multiplyByScalar(this.options.strength);
  }

  warmStart(warmStartImpulseRatio: number): void {
    this.totalLambdaRotationComponent.scale(warmStartImpulseRatio);
    this.applyDirectImpulse(this.totalLambdaRotationComponent);
  }

  solveVelocity(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // compute the partial lambda for current velocity
    lambda.subtractVectors(bodyA!.angularVelocity, bodyB!.angularVelocity);
    lambda.scale(this.options.velocityBaumgarte);
    lambda.transformVectorFromMat3(lambda, this.effectiveMassRotationComponent);

    this.totalLambdaRotationComponent.addVector(lambda);
    this.applyDirectImpulse(lambda);
  }

  solvePosition(inverseInitialRotationAToB: Quat): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    inverseRotationA.conjugateQuat(bodyA.orientation);

    quaternionError.multiplyQuats(bodyB.orientation, inverseInitialRotationAToB);
    quaternionError.multiplyQuats(quaternionError, inverseRotationA);

    // TODO: this only works if error is small, handle large errors
    quaternionError.intoEuler(eulerError);

    if (eulerError.isNearZero(1e-18)) {
      return;
    }

    lambda.scaleVector(eulerError, -this.options.positionBaumgarte);
    lambda.transformVectorFromMat3(lambda, this.effectiveMassRotationComponent);

    if (bodyA.type === BodyType.dynamic) {
      angularImpulse.transformVectorFromMat3(lambda, this.mInvI1);
      angularImpulse.scaleVector(angularImpulse, 1);
      bodyA.subRotationDelta(angularImpulse);
    }

    if (bodyB.type === BodyType.dynamic) {
      angularImpulse.transformVectorFromMat3(lambda, this.mInvI2);
      angularImpulse.scaleVector(angularImpulse, 1);
      bodyB.addRotationDelta(angularImpulse);
    }
  }
}

const lambda = /*@__PURE__*/ Vec3.create();
const quaternionError = /*@__PURE__*/ Quat.create();
const inverseRotationA = /*@__PURE__*/ Quat.create();
const eulerError = /*@__PURE__*/ Vec3.create();
const angularImpulse = /*@__PURE__*/ Vec3.create();
