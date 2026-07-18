import { createClass, ChildType, NumberType, props } from "monomorph";
import { baseConstraintProps, ConstraintInterface, ConstraintType, ReferenceFrame } from "./BaseConstraint";
import { Vec3 } from "../math/Vec3";
import { Spring } from "./components/Spring";
import { AxisComponent } from "./components/AxisComponent";
import type { World } from "../world";
import { Mat4 } from "../math/Mat4";

const transformLocalToWorld = /*@__PURE__*/ Mat4.create();
const worldToLocalTransformA = /*@__PURE__*/ Mat4.create();
const worldToLocalTransformB = /*@__PURE__*/ Mat4.create();
const localToWorldTransformA = /*@__PURE__*/ Mat4.create();
const localToWorldTransformB = /*@__PURE__*/ Mat4.create();
const armA = /*@__PURE__*/ Vec3.create();
const armB = /*@__PURE__*/ Vec3.create();
const vectorAB = /*@__PURE__*/ Vec3.create();

const distanceConstraintProps = props({
  ...baseConstraintProps,
  positionA: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  positionB: ChildType(Vec3, { x: 0, y: 0, z: 0 }),
  minDistance: -1,
  maxDistance: -1,
  spring: Spring,
  axisComponent: AxisComponent,
  localPositionA: ChildType(Vec3, undefined, true),
  localPositionB: ChildType(Vec3, undefined, true),
  worldPositionA: ChildType(Vec3, undefined, true),
  worldPositionB: ChildType(Vec3, undefined, true),
  worldNormal: ChildType(Vec3, undefined, true),
  minLambda: NumberType(0, true),
  maxLambda: NumberType(0, true),
});

export class DistanceConstraint
  extends createClass<DistanceConstraint>()(distanceConstraintProps)
  implements ConstraintInterface
{
  type: ConstraintType.distanceConstraint = ConstraintType.distanceConstraint;
  declare world: World;

  deactivate(): void {
    this.axisComponent.deactivate();
  }

  getLocalPoints(outA: Vec3, outB: Vec3): void {
    outA.copy(this.localPositionA);
    outB.copy(this.localPositionB);
  }

  getWorldPoints(outA: Vec3, outB: Vec3): void {
    transformLocalToWorld.fromRotationTranslation(this.bodyA!.orientation, this.bodyA!.position);
    outA.transformVectorFromMat4(this.localPositionA, transformLocalToWorld);

    transformLocalToWorld.fromRotationTranslation(this.bodyB!.orientation, this.bodyB!.position);
    outB.transformVectorFromMat4(this.localPositionB, transformLocalToWorld);
  }

  computeLocalPositions(): void {
    if (this.referenceFrame === ReferenceFrame.local) {
      this.localPositionA.copy(this.positionA);
      this.localPositionB.copy(this.positionB);
    } else {
      worldToLocalTransformA.fromInverseRotationAndTranslation(
        this.bodyA!.orientation,
        this.bodyA!.computedCenterOfMassPosition
      );
      worldToLocalTransformB.fromInverseRotationAndTranslation(
        this.bodyB!.orientation,
        this.bodyB!.computedCenterOfMassPosition
      );
      this.localPositionA.transformVectorFromMat4(this.positionA, worldToLocalTransformA);
      this.localPositionB.transformVectorFromMat4(this.positionB, worldToLocalTransformB);
    }
  }

  computeWorldPositions(): void {
    if (this.referenceFrame === ReferenceFrame.local) {
      localToWorldTransformA.fromRotationTranslation(this.bodyA!.orientation, this.bodyA!.computedCenterOfMassPosition);
      localToWorldTransformB.fromRotationTranslation(this.bodyB!.orientation, this.bodyB!.computedCenterOfMassPosition);
      this.worldPositionA.transformVectorFromMat4(this.positionA, localToWorldTransformA);
      this.worldPositionB.transformVectorFromMat4(this.positionB, localToWorldTransformB);
    } else {
      this.worldPositionA.copy(this.positionA);
      this.worldPositionB.copy(this.positionB);
    }
  }

  computeDistanceLimits(): void {
    const distance = this.worldPositionA.distance(this.worldPositionB);
    let minDistance: number;
    let maxDistance: number;

    if (this.minDistance < 0 && this.maxDistance < 0) {
      minDistance = distance;
      maxDistance = distance;
    } else {
      minDistance = this.minDistance < 0 ? Math.min(distance, this.maxDistance) : this.minDistance;
      maxDistance = this.maxDistance < 0 ? Math.max(distance, this.minDistance) : this.maxDistance;
    }

    // #v-ifdef DEV
    // assert that minDistance is less than or equal to maxDistance
    if (minDistance > maxDistance) {
      throw new Error(
        "DistanceConstraint.computeDistanceLimits: minDistance must be less than or equal to maxDistance"
      );
    }
    // #v-endif

    this.minDistance = minDistance;
    this.maxDistance = maxDistance;
  }

  warmStart(deltaTimeSeconds: number, warmStartImpulseRatio: number): void {
    this.setComponentData();
    this.axisComponent.warmStart(this.worldNormal, warmStartImpulseRatio);
  }

  initVelocityConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();

    // update world positions
    this.computeWorldPositions();

    // update world normal

    vectorAB.subtractVectors(this.worldPositionB, this.worldPositionA);
    const distanceAB = vectorAB.length();
    if (distanceAB > 0) {
      this.worldNormal.copy(vectorAB).scale(1 / distanceAB);
    } else {
      // TODO: should we assert here?
    }

    // update moment arms

    armA.subtractVectors(this.worldPositionB, this.bodyA!.computedCenterOfMassPosition);
    armB.subtractVectors(this.worldPositionB, this.bodyB!.computedCenterOfMassPosition);

    let error: number | undefined = undefined;

    // case: no distance difference, push out or pull in
    if (this.minDistance === this.maxDistance) {
      error = distanceAB - this.minDistance;
      this.minLambda = -Infinity;
      this.maxLambda = +Infinity;
    }
    // case: below min distance, push out
    else if (distanceAB <= this.minDistance) {
      error = distanceAB - this.minDistance;
      this.minLambda = 0;
      this.maxLambda = +Infinity;
    }
    // case: above max distance, pull in
    else if (distanceAB >= this.maxDistance) {
      error = distanceAB - this.maxDistance;
      this.minLambda = -Infinity;
      this.maxLambda = 0;
    }
    // case: between min and max distance, no action
    else {
      this.axisComponent.deactivate();
    }

    if (error !== undefined) {
      this.axisComponent.setup(deltaTimeSeconds, armA, armB, this.worldNormal, 0, error, this.spring);
    }
  }

  solveVelocityConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();
    if (!this.axisComponent.isActive()) {
      return;
    }
    this.axisComponent.solveVelocity(this.worldNormal, this.minLambda, this.maxLambda);
  }

  solvePositionConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();
    // only solve if no spring effect
    if (this.spring.frequency > 0) {
      return;
    }

    this.computeWorldPositions();

    vectorAB.subtractVectors(this.worldPositionB, this.worldPositionA);

    const distance = vectorAB.dot(this.worldNormal);

    let positionError = 0;
    if (distance < this.minDistance) {
      positionError = distance - this.minDistance;
    } else if (distance > this.maxDistance) {
      positionError = distance - this.maxDistance;
    }

    if (positionError === 0) {
      return;
    }

    this.initVelocityConstraint(deltaTimeSeconds);
    this.axisComponent.solvePosition(this.worldNormal, positionError);
  }

  setComponentData(): void {
    // @ts-ignore
    this.world = this.bodyA!.world;
    // @ts-ignore
    this.axisComponent.world = this.bodyA!.world;
    this.axisComponent.bodyA = this.bodyA!;
    this.axisComponent.bodyB = this.bodyB!;
  }
}

const oldCreate = DistanceConstraint.create;
DistanceConstraint.create = function () {
  const constraint = oldCreate.apply(this, arguments as any);
  constraint.setComponentData();
  constraint.computeLocalPositions();
  constraint.computeWorldPositions();
  constraint.computeDistanceLimits();
  constraint.worldNormal.fromArray([0, 1, 0]);
  constraint.deactivate();
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyA!);
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyB!);
  return constraint;
};
