import { createClass, ChildType, props } from "monomorph";
import { baseConstraintProps, ConstraintInterface, ConstraintType, ReferenceFrame } from "./BaseConstraint";
import { Vec3 } from "../math/Vec3";
import { PointConstraintComponent } from "./components/PointConstraintComponent";
import type { World } from "../world";
import { Isometry } from "../math/Isometry";
import { Mat4 } from "../math/Mat4";

const transformWorldToLocalA = /*@__PURE__*/ Isometry.create();
const transformWorldToLocalB = /*@__PURE__*/ Isometry.create();
const transformLocalToWorld = /*@__PURE__*/ Mat4.create();

// baseConstraintProps;

const pointConstraintProps = props({
  ...baseConstraintProps,
  positionA: Vec3,
  positionB: Vec3,
  localPositionA: ChildType(Vec3, undefined, true),
  localPositionB: ChildType(Vec3, undefined, true),
  translationComponent: PointConstraintComponent,
});

export class PointConstraint
  extends createClass<PointConstraint>()(pointConstraintProps)
  implements ConstraintInterface
{
  type: ConstraintType.pointConstraint = ConstraintType.pointConstraint;
  declare world: World;

  deactivate(): void {
    this.translationComponent.deactivate();
  }

  computeLocalPositions(): void {
    if (this.referenceFrame === ReferenceFrame.local) {
      this.localPositionA.copy(this.positionA);
      this.localPositionB.copy(this.positionB);
    } else {
      transformWorldToLocalA.fromInverseRotationAndTranslation(
        this.bodyA!.orientation,
        this.bodyA!.computedCenterOfMassPosition
      );
      transformWorldToLocalB.fromInverseRotationAndTranslation(
        this.bodyB!.orientation,
        this.bodyB!.computedCenterOfMassPosition
      );

      this.localPositionA.transformVectorFromMat4(this.positionA, transformWorldToLocalA.matrix);
      this.localPositionB.transformVectorFromMat4(this.positionB, transformWorldToLocalB.matrix);
    }
  }

  getLocalPoints(outA: Vec3, outB: Vec3): void {
    outA.copy(this.localPositionA);
    outB.copy(this.localPositionB);
  }

  getWorldPoints(outA: Vec3, outB: Vec3): void {
    transformLocalToWorld.fromRotationTranslation(this.bodyA!.orientation, this.bodyA!.computedCenterOfMassPosition);
    outA.transformVectorFromMat4(this.localPositionA, transformLocalToWorld);

    transformLocalToWorld.fromRotationTranslation(this.bodyB!.orientation, this.bodyB!.computedCenterOfMassPosition);
    outB.transformVectorFromMat4(this.localPositionB, transformLocalToWorld);
  }

  initVelocityConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();
    this.translationComponent.setup(this.localPositionA, this.localPositionB);
  }

  warmStart(deltaTimeSeconds: number, warmStartImpulseRatio: number): void {
    this.setComponentData();
    this.translationComponent.warmStart(warmStartImpulseRatio);
  }

  solveVelocityConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();
    this.translationComponent.solveVelocity();
  }

  solvePositionConstraint(deltaTimeSeconds: number): void {
    this.setComponentData();
    this.translationComponent.setup(this.localPositionA, this.localPositionB);
    this.translationComponent.solvePosition();
  }

  setComponentData(): void {
    // @ts-ignore
    this.world = this.bodyA!.world;
    // @ts-ignore
    this.translationComponent.world = this.bodyA!.world;
    this.translationComponent.bodyA = this.bodyA!;
    this.translationComponent.bodyB = this.bodyB!;
  }
}

const oldCreate = PointConstraint.create;
PointConstraint.create = function () {
  const constraint = oldCreate.apply(this, arguments as any);
  constraint.setComponentData();
  constraint.computeLocalPositions();
  constraint.deactivate();
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyA!);
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyB!);

  return constraint;
};
