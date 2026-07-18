import {
  createClass,
  LazyReferenceType,
  ChildType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { ConstraintOptions } from "../ConstraintOptions";
import { Body, BodyType } from "../../physics/Body";
import { Vec3 } from "../../math/Vec3";
import { SpringComponent } from "./SpringComponent";
import type { World } from "../../world";
import { Mat3 } from "../../math/Mat3";
import { Spring, SpringMode } from "./Spring";
import { clamp } from "../../math/scalarHelpers";

const linearVelocityBA = /*@__PURE__*/ Vec3.create();
const inverseInertiaA = /*@__PURE__*/ Mat3.create();
const inverseInertiaB = /*@__PURE__*/ Mat3.create();
const linearImpulse = /*@__PURE__*/ Vec3.create();
const angularImpulse = /*@__PURE__*/ Vec3.create();

export const axisComponentProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  options: ChildType(ConstraintOptions, {
    positionBaumgarte: 0.8,
    velocityBaumgarte: 1.0,
    strength: 1.0,
  }),
  mR1PlusUxAxis: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  mR2xAxis: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  mInvI1_R1PlusUxAxis: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  mInvI2_R2xAxis: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  effectiveMass: 0,
  totalLambda: 0,
  springComponent: SpringComponent,
});

export class AxisComponent extends createClass<AxisComponent>()(axisComponentProps) {
  declare world: World;

  deactivate(): void {
    this.effectiveMass = 0;
    this.totalLambda = 0;
  }

  isActive(): boolean {
    return this.effectiveMass > 0;
  }

  computeInverseEffectiveMass(
    inverseMassA: number,
    inverseMassB: number,
    inverseInertiaA: Mat3,
    inverseInertiaB: Mat3,
    momentArmA: Vec3,
    momentArmB: Vec3,
    direction: Vec3
  ): number {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // #v-ifdef DEV
    // assert that the direction is normalized within some tolerance
    if (direction.isNormalized(1e-5) === false) {
      throw new Error("direction must be normalized");
    }
    // #v-endif

    // zero out the linear jacobians (to handle static bodies)
    this.mR1PlusUxAxis.zero();
    this.mR2xAxis.zero();

    // if not a static body, calculate the linear jacobians
    if (bodyA.type !== BodyType.static) {
      this.mR1PlusUxAxis.crossVectors(momentArmA, direction);
    }

    if (bodyB.type !== BodyType.static) {
      this.mR2xAxis.crossVectors(momentArmB, direction);
    }

    // the inverse effective mass is K = J * M^-1 * J_T
    let inverseEffectiveMass = 0;

    if (bodyA.type === BodyType.dynamic) {
      this.mInvI1_R1PlusUxAxis.transformVectorFromMat3(this.mR1PlusUxAxis, inverseInertiaA);
      inverseEffectiveMass += inverseMassA + this.mInvI1_R1PlusUxAxis.dot(this.mR1PlusUxAxis);
    }

    if (bodyB.type === BodyType.dynamic) {
      this.mInvI2_R2xAxis.transformVectorFromMat3(this.mR2xAxis, inverseInertiaB);
      inverseEffectiveMass += inverseMassB + this.mInvI2_R2xAxis.dot(this.mR2xAxis);
    }

    return inverseEffectiveMass;
  }

  // TODO: this is copied from DirectionalConstraint, should be refactored
  getTotalLambda(direction: Vec3): number {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // #v-ifdef DEV
    // assert at least one body is dynamic
    if (bodyA.type !== BodyType.dynamic && bodyB.type !== BodyType.dynamic) {
      throw new Error("at least one body must be dynamic");
    }
    // #v-endif
    // calculate the jacobian multiplied by the velocity
    let jv = 0;

    // jacobian multiplied by the linear relative velocity

    linearVelocityBA.subtractVectors(bodyA.linearVelocity, bodyB.linearVelocity);

    jv += direction.dot(linearVelocityBA);

    // jacobian multiplied by the angular relative velocity

    if (bodyA.type !== BodyType.static) {
      jv += this.mR1PlusUxAxis.dot(bodyA.angularVelocity);
    }

    if (bodyB.type !== BodyType.static) {
      jv -= this.mR2xAxis.dot(bodyB.angularVelocity);
    }

    const springBias = this.springComponent.getBias(this.totalLambda);
    const lambda = this.effectiveMass * (jv - springBias);

    const accumulatedLambda = this.totalLambda + lambda;

    return accumulatedLambda;
  }

  applyDirectImpulse(direction: Vec3, lambda: number): void {
    if (lambda === 0) {
      return;
    }

    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    if (bodyA.type === BodyType.dynamic) {
      linearImpulse.scaleVector(direction, lambda * bodyA.inverseMass);
      angularImpulse.scaleVector(this.mInvI1_R1PlusUxAxis, lambda);
      bodyA.linearVelocity.subtractVectors(bodyA.linearVelocity, linearImpulse);
      bodyA.angularVelocity.subtractVectors(bodyA.angularVelocity, angularImpulse);
    }

    if (bodyB.type === BodyType.dynamic) {
      linearImpulse.scaleVector(direction, lambda * bodyB.inverseMass);
      angularImpulse.scaleVector(this.mInvI2_R2xAxis, lambda);
      bodyB.linearVelocity.addVectors(bodyB.linearVelocity, linearImpulse);
      bodyB.angularVelocity.addVectors(bodyB.angularVelocity, angularImpulse);
    }
  }

  setup(deltaTime: number, armA: Vec3, armB: Vec3, direction: Vec3, bias: number, error: number, spring: Spring): void {
    // calculate effective mass
    const inverseMassA = this.bodyA!.inverseMass;
    const inverseMassB = this.bodyB!.inverseMass;

    this.bodyA!.computeInverseInertiaTensor(inverseInertiaA);
    this.bodyB!.computeInverseInertiaTensor(inverseInertiaB);

    const inverseEffectiveMass = this.computeInverseEffectiveMass(
      inverseMassA,
      inverseMassB,
      inverseInertiaA,
      inverseInertiaB,
      armA,
      armB,
      direction
    );

    switch (true) {
      case inverseEffectiveMass === 0: {
        this.deactivate();
        break;
      }

      case spring.mode === SpringMode.UseFrequency: {
        this.effectiveMass = this.springComponent.setupWithFrequency(
          deltaTime,
          inverseEffectiveMass,
          bias,
          error,
          spring.frequency,
          spring.damping
        );
        break;
      }

      case spring.mode === SpringMode.UseStiffness: {
        this.effectiveMass = this.springComponent.setupWithStiffness(
          deltaTime,
          inverseEffectiveMass,
          bias,
          error,
          spring.stiffness,
          spring.damping
        );
        break;
      }

      default: {
        throw new Error("Invalid settings");
      }
    }

    this.effectiveMass *= this.options.strength;
  }

  warmStart(direction: Vec3, warmStartImpulseRatio: number): void {
    this.totalLambda *= warmStartImpulseRatio;
    this.applyDirectImpulse(direction, this.totalLambda);
  }

  solveVelocity(direction: Vec3, minLambda: number, maxLambda: number): void {
    let totalLambda = this.getTotalLambda(direction);
    totalLambda *= this.options.velocityBaumgarte;
    totalLambda = clamp(totalLambda, minLambda, maxLambda);
    const deltaLambda = totalLambda - this.totalLambda;
    this.totalLambda = totalLambda;
    this.applyDirectImpulse(direction, deltaLambda);
  }

  solvePosition(direction: Vec3, error: number): void {
    const bodyA = this.bodyA!;
    const bodyB = this.bodyB!;

    // // TODO: do we need the check of active?
    // if (error === 0 || this.isActive()) {
    //   return;
    // }

    if (error === 0) {
      return;
    }

    const lambda = this.effectiveMass * error * -this.options.positionBaumgarte;

    if (bodyA.type === BodyType.dynamic) {
      linearImpulse.scaleVector(direction, lambda * bodyA.inverseMass);
      bodyA.computedCenterOfMassPosition.subtractVectors(bodyA.computedCenterOfMassPosition, linearImpulse);

      angularImpulse.scaleVector(this.mInvI1_R1PlusUxAxis, lambda);
      bodyA.subRotationDelta(angularImpulse);
    }

    if (bodyB.type === BodyType.dynamic) {
      linearImpulse.scaleVector(direction, lambda * bodyB.inverseMass);
      bodyB.computedCenterOfMassPosition.addVectors(bodyB.computedCenterOfMassPosition, linearImpulse);

      angularImpulse.scaleVector(this.mInvI2_R2xAxis, lambda);
      bodyB.addRotationDelta(angularImpulse);
    }
  }
}
