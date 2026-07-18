import {
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { Body, BodyType } from "../../physics/Body";
import { ConstraintOptions } from "../ConstraintOptions";
import { Vec3 } from "../../math/Vec3";
import { Mat3 } from "../../math/Mat3";
import type { World } from "../../world";

const spinBA = /*@__PURE__*/ Vec3.create();
const impulse = /*@__PURE__*/ Vec3.create();
const axisA2 = /*@__PURE__*/ Vec3.create();
const perpendicular = /*@__PURE__*/ Vec3.create();
const summedInverseInertia = /*@__PURE__*/ Mat3.create();
const massBA = /*@__PURE__*/ Vec3.create();
const massCA = /*@__PURE__*/ Vec3.create();

const hingeComponentProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  options: ChildType(ConstraintOptions, {
    positionBaumgarte: 0.8,
    velocityBaumgarte: 1.0,
    strength: 1.0,
  }),
  axisA: ChildType(Vec3, undefined, true),
  axisB: ChildType(Vec3, undefined, true),
  axisC: ChildType(Vec3, undefined, true),
  crossBA: ChildType(Vec3, undefined, true),
  crossCA: ChildType(Vec3, undefined, true),
  effectiveMass00: NumberType(0, true),
  effectiveMass01: NumberType(0, true),
  effectiveMass10: NumberType(0, true),
  effectiveMass11: NumberType(0, true),
  inverseInertiaA: ChildType(Mat3, undefined, true),
  inverseInertiaB: ChildType(Mat3, undefined, true),
  totalLambdaA: NumberType(0, true),
  totalLambdaB: NumberType(0, true),
});

function getOrthogonalVector(out: Vec3, a: Vec3) {
  // y closer to zero, project onto xz plane
  if (Math.abs(a.x) > Math.abs(a.y)) {
    out.fromArray([a.z, 0, -a.x]);
  }
  // x closer to zero, project onto yz plane
  else {
    out.fromArray([0, a.z, -a.y]);
  }
}

export class HingeComponent extends createClass<HingeComponent>()(hingeComponentProps) {
  declare world: World;

  deactivate(): void {
    this.effectiveMass00 = 0;
    this.effectiveMass01 = 0;
    this.totalLambdaA = 0;
    this.totalLambdaB = 0;
  }

  applyDirectImpulse(lambdaA: number, lambdaB: number): void {
    if (lambdaA === 0 && lambdaB === 0) {
      return;
    }

    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    impulse.zero();
    impulse.addScaledVector(this.crossBA, lambdaA);
    impulse.addScaledVector(this.crossCA, lambdaB);

    if (bodyA.type === BodyType.dynamic) {
      bodyA.angularVelocity.subRotatedVector(impulse, this.inverseInertiaA);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.angularVelocity.addRotatedVector(impulse, this.inverseInertiaB);
    }
  }

  warmStart(warmStartImpulseRatio: number): void {
    this.totalLambdaA *= warmStartImpulseRatio;
    this.totalLambdaB *= warmStartImpulseRatio;
    this.applyDirectImpulse(this.totalLambdaA, this.totalLambdaB);
  }

  solveVelocity(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    spinBA.subtractVectors(bodyA.angularVelocity, bodyB.angularVelocity);

    const jvA = this.crossBA.dot(spinBA);
    const jvB = this.crossCA.dot(spinBA);

    const lambdaA = this.options.velocityBaumgarte * (this.effectiveMass00 * jvA + this.effectiveMass10 * jvB);
    const lambdaB = this.options.velocityBaumgarte * (this.effectiveMass01 * jvA + this.effectiveMass11 * jvB);

    this.totalLambdaA += lambdaA;
    this.totalLambdaB += lambdaB;

    this.applyDirectImpulse(lambdaA, lambdaB);
  }

  solvePosition(): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // Constraint needs Axis of body 1 perpendicular to both B and C from body 2 (which are both perpendicular to the Axis of body 2)
    const cA = this.axisA.dot(this.axisB);
    const cB = this.axisA.dot(this.axisC);
    // TODO: we may need a check for "close to zero" instead of "equal to zero"
    if (cA == 0 && cB == 0) {
      return;
    }

    const lambdaA = -this.options.positionBaumgarte * (this.effectiveMass00 * cA + this.effectiveMass10 * cB);
    const lambdaB = -this.options.positionBaumgarte * (this.effectiveMass01 * cA + this.effectiveMass11 * cB);

    impulse.zero();
    impulse.addScaledVector(this.crossBA, lambdaA);
    impulse.addScaledVector(this.crossCA, lambdaB);

    if (bodyA.type === BodyType.dynamic) {
      bodyA.subRotationPositionImpulse(impulse, this.inverseInertiaA);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.addRotationPositionImpulse(impulse, this.inverseInertiaB);
    }
  }

  setup(hingeAxisA: Vec3, hingeAxisB: Vec3): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    this.axisA.copy(hingeAxisA);

    axisA2.copy(hingeAxisB);

    let dot = this.axisA.dot(axisA2);
    if (dot <= 1e-3) {
      // World space axes are more than 90 degrees apart, get a perpendicular vector in the plane formed by mA1 and a2 as hinge axis until the rotation is less than 90 degrees

      // perpendicular.copy(axisA2).subScaledVector(this.axisA, dot);
      perpendicular.addScaledToVector(axisA2, this.axisA, -dot);
      if (perpendicular.squaredLength() < 1e-6) {
        // mA1 ~ -a2, take random perpendicular
        // perpendicular.copy(this.axisA.computeNormalizedPerpendicular());
        getOrthogonalVector(perpendicular, this.axisA);
        perpendicular.normalize();
      }

      axisA2.zero();
      axisA2.addScaledVector(perpendicular, 0.99);
      axisA2.addScaledVector(this.axisA, 0.01);
      axisA2.normalize();
    }

    getOrthogonalVector(this.axisB, axisA2);
    this.axisB.normalize();

    this.axisC.crossVectors(axisA2, this.axisB);
    this.axisC.normalize();

    // Calculate properties used during constraint solving
    if (bodyA.type === BodyType.dynamic) {
      bodyA.computeInverseInertiaTensor(this.inverseInertiaA);
    } else {
      this.inverseInertiaA.zero();
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.computeInverseInertiaTensor(this.inverseInertiaB);
    } else {
      this.inverseInertiaB.zero();
    }

    this.crossBA.crossVectors(this.axisB, this.axisA);
    this.crossCA.crossVectors(this.axisC, this.axisA);

    summedInverseInertia.addMatrices(this.inverseInertiaA, this.inverseInertiaB);

    massBA.transformVectorFromMat3(this.crossBA, summedInverseInertia);
    massCA.transformVectorFromMat3(this.crossCA, summedInverseInertia);

    const effectiveMass00 = this.crossBA.dot(massBA);
    const effectiveMass01 = this.crossBA.dot(massCA);
    const effectiveMass10 = this.crossCA.dot(massBA);
    const effectiveMass11 = this.crossCA.dot(massCA);

    const determinant = effectiveMass00 * effectiveMass11 - effectiveMass01 * effectiveMass10;
    // TODO: we may need a check for "close to zero" instead of "equal to zero"
    if (determinant === 0) {
      this.deactivate();
    } else {
      this.effectiveMass00 = effectiveMass11 / determinant;
      this.effectiveMass01 = -effectiveMass10 / determinant;
      this.effectiveMass10 = -effectiveMass01 / determinant;
      this.effectiveMass11 = effectiveMass00 / determinant;
    }

    this.effectiveMass00 *= this.options.strength;
    this.effectiveMass01 *= this.options.strength;
    this.effectiveMass10 *= this.options.strength;
    this.effectiveMass11 *= this.options.strength;
  }
}
