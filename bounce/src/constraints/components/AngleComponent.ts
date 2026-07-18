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
import { SpringComponent } from "./SpringComponent";
import { Vec3 } from "../../math/Vec3";
import type { World } from "../../world";
import { clamp } from "../../math/scalarHelpers";
import { Spring, SpringMode } from "./Spring";

const spinBA = /*@__PURE__*/ Vec3.create();
const deltaSpin = /*@__PURE__*/ Vec3.create();
const inverseEffectiveMass = /*@__PURE__*/ Vec3.create();

export const angleComponentProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  options: ChildType(ConstraintOptions, {
    positionBaumgarte: 0.8,
    velocityBaumgarte: 1.0,
    strength: 1.0,
  }),
  springConstraintPart: ChildType(SpringComponent, undefined, true),
  effectiveMass: NumberType(0, true),
  effectiveInverseInertiaA: ChildType(Vec3, undefined, true),
  effectiveInverseInertiaB: ChildType(Vec3, undefined, true),
  totalLambda: NumberType(0, true),
});

export class AngleComponent extends createClass<AngleComponent>()(angleComponentProps) {
  declare world: World;

  deactivate(): void {
    this.effectiveMass = 0;
    this.totalLambda = 0;
  }

  isActive(): boolean {
    return this.effectiveMass !== 0;
  }

  applyDirectImpulse(bodyA: Body, bodyB: Body, impulse: number): void {
    if (impulse === 0) {
      return;
    }

    if (bodyA.type === BodyType.dynamic) {
      bodyA.angularVelocity.subScaledVector(this.effectiveInverseInertiaA, impulse);
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.angularVelocity.addScaledVector(this.effectiveInverseInertiaB, impulse);
    }
  }

  warmStart(bodyA: Body, bodyB: Body, warmStartImpulseRatio: number): void {
    this.totalLambda *= warmStartImpulseRatio;
    this.applyDirectImpulse(bodyA, bodyB, this.totalLambda);
  }

  solveVelocity(bodyA: Body, bodyB: Body, worldSpaceAxis: Vec3, minLambda: number, maxLambda: number): void {
    spinBA.subtractVectors(bodyA.angularVelocity, bodyB.angularVelocity);

    let lambda =
      this.effectiveMass * (worldSpaceAxis.dot(spinBA) - this.springConstraintPart.getBias(this.totalLambda));
    lambda *= this.options.velocityBaumgarte;
    const newLambda = clamp(this.totalLambda + lambda, minLambda, maxLambda);
    lambda = newLambda - this.totalLambda;
    this.totalLambda = newLambda;
    this.applyDirectImpulse(bodyA, bodyB, lambda);
  }

  solvePosition(bodyA: Body, bodyB: Body, constraint: number): void {
    if (constraint === 0 || this.springConstraintPart.isActive()) {
      return;
    }

    const lambda = -this.effectiveMass * constraint * this.options.positionBaumgarte;

    if (bodyA.type === BodyType.dynamic) {
      deltaSpin.copy(this.effectiveInverseInertiaA).scale(lambda);
      bodyA.subRotationDelta(deltaSpin);
    }

    if (bodyB.type === BodyType.dynamic) {
      deltaSpin.copy(this.effectiveInverseInertiaB).scale(lambda);
      bodyB.addRotationDelta(deltaSpin);
    }
  }

  setupInverseEffectiveMass(bodyA: Body, bodyB: Body, axis: Vec3): number {
    // TODO: assert axis is normalized?

    if (bodyA.type === BodyType.dynamic) {
      bodyA.computeEffectiveInverseInertiaVector(this.effectiveInverseInertiaA, bodyA.orientation, axis);
    } else {
      this.effectiveInverseInertiaA.zero();
    }

    if (bodyB.type === BodyType.dynamic) {
      bodyB.computeEffectiveInverseInertiaVector(this.effectiveInverseInertiaB, bodyB.orientation, axis);
    } else {
      this.effectiveInverseInertiaB.zero();
    }

    inverseEffectiveMass.addVectors(this.effectiveInverseInertiaA, this.effectiveInverseInertiaB);
    return axis.dot(inverseEffectiveMass);
  }

  setup(bodyA: Body, bodyB: Body, worldSpaceAxis: Vec3, bias: number = 0.0): void {
    const inverseEffectiveMass = this.setupInverseEffectiveMass(bodyA, bodyB, worldSpaceAxis);

    if (inverseEffectiveMass === 0) {
      this.deactivate();
    } else {
      this.effectiveMass = 1 / inverseEffectiveMass;
      this.springConstraintPart.setupSpringPropertiesWithBias(bias);
    }
    this.effectiveMass *= this.options.strength;
  }

  setupWithFrequency(
    bodyA: Body,
    bodyB: Body,
    worldSpaceAxis: Vec3,
    bias: number,
    constraint: number,
    frequency: number,
    damping: number,
    deltaTime: number
  ): void {
    const inverseEffectiveMass = this.setupInverseEffectiveMass(bodyA, bodyB, worldSpaceAxis);

    if (inverseEffectiveMass === 0) {
      this.deactivate();
    } else {
      this.effectiveMass = this.springConstraintPart.setupWithFrequency(
        deltaTime,
        inverseEffectiveMass,
        bias,
        constraint,
        frequency,
        damping
      );
    }
  }

  setupWithStiffness(
    bodyA: Body,
    bodyB: Body,
    worldSpaceAxis: Vec3,
    bias: number,
    constraint: number,
    stiffness: number,
    damping: number,
    deltaTime: number
  ): void {
    const inverseEffectiveMass = this.setupInverseEffectiveMass(bodyA, bodyB, worldSpaceAxis);

    if (inverseEffectiveMass === 0) {
      this.deactivate();
    } else {
      this.effectiveMass = this.springConstraintPart.setupWithStiffness(
        deltaTime,
        inverseEffectiveMass,
        bias,
        constraint,
        stiffness,
        damping
      );
    }
  }

  setupWithSpring(
    bodyA: Body,
    bodyB: Body,
    worldSpaceAxis: Vec3,
    bias: number,
    constraint: number,
    spring: Spring,
    deltaTime: number
  ): void {
    const inverseEffectiveMass = this.setupInverseEffectiveMass(bodyA, bodyB, worldSpaceAxis);

    if (inverseEffectiveMass === 0) {
      this.deactivate();
      return;
    }

    switch (spring.mode) {
      case SpringMode.UseFrequency: {
        this.effectiveMass = this.springConstraintPart.setupWithFrequency(
          deltaTime,
          inverseEffectiveMass,
          bias,
          constraint,
          spring.frequency,
          spring.damping
        );
        break;
      }

      case SpringMode.UseStiffness: {
        this.effectiveMass = this.springConstraintPart.setupWithStiffness(
          deltaTime,
          inverseEffectiveMass,
          bias,
          constraint,
          spring.stiffness,
          spring.damping
        );
        break;
      }

      default: {
        throw new Error("Invalid spring mode");
      }
    }
  }
}
