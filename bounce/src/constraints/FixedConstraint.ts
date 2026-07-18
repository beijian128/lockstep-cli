import { createClass, ChildType, props } from "monomorph";
import { baseConstraintProps, ConstraintInterface, ConstraintType, ReferenceFrame } from "./BaseConstraint";
import { Vec3 } from "../math/Vec3";
import { Quat } from "../math/Quat";
import { PointConstraintComponent } from "./components/PointConstraintComponent";
import { RotationEulerComponent } from "./components/RotationEulerComponent";
import type { World } from "../world";
import { Mat4 } from "../math/Mat4";
import { Mat3 } from "../math/Mat3";

const transformLocalToWorld = /*@__PURE__*/ Mat4.create();
const constraintRotationA = /*@__PURE__*/ Mat3.create();
const constraintRotationB = /*@__PURE__*/ Mat3.create();
const constraintQuaternionA = /*@__PURE__*/ Quat.create();
const constraintQuaternionB = /*@__PURE__*/ Quat.create();

const anchor = /*@__PURE__*/ Vec3.create();
const transformWorldToLocalA = /*@__PURE__*/ Mat4.create();
const transformWorldToLocalB = /*@__PURE__*/ Mat4.create();
const inverseRotationB = /*@__PURE__*/ Quat.create();

const fixedConstraintProps = props({
  ...baseConstraintProps,
  positionA: ChildType(Vec3),
  positionB: ChildType(Vec3),
  axisXA: ChildType(Vec3, { x: 1, y: 0, z: 0 }),
  axisXB: ChildType(Vec3, { x: 1, y: 0, z: 0 }),
  axisYA: ChildType(Vec3, { x: 0, y: 1, z: 0 }),
  axisYB: ChildType(Vec3, { x: 0, y: 1, z: 0 }),
  localPositionA: ChildType(Vec3, undefined, true),
  localPositionB: ChildType(Vec3, undefined, true),
  localAxisXA: ChildType(Vec3, undefined, true),
  localAxisXB: ChildType(Vec3, undefined, true),
  localAxisYA: ChildType(Vec3, undefined, true),
  localAxisYB: ChildType(Vec3, undefined, true),
  localAxisZA: ChildType(Vec3, undefined, true),
  localAxisZB: ChildType(Vec3, undefined, true),
  inverseInitialRotationAToB: ChildType(Quat, undefined, true),
  translationComponent: PointConstraintComponent,
  rotationComponent: RotationEulerComponent,
});

export class FixedConstraint
  extends createClass<FixedConstraint>()(fixedConstraintProps)
  implements ConstraintInterface
{
  type: ConstraintType.fixedConstraint = ConstraintType.fixedConstraint;
  declare world: World;

  deactivate(): void {
    this.translationComponent.deactivate();
    this.rotationComponent.deactivate();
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

  getInverseInitialRotationAToB(out: Quat): void {
    this.localAxisXA.copy(this.axisXA);
    this.localAxisXB.copy(this.axisXB);
    this.localAxisYA.copy(this.axisYA);
    this.localAxisYB.copy(this.axisYB);

    if (this.localAxisXA.exactEquals(this.localAxisXB) && this.localAxisYA.exactEquals(this.localAxisYB)) {
      this.inverseInitialRotationAToB.identity();
    } else {
      // normalize the local axes
      this.localAxisXA.normalize();
      this.localAxisXB.normalize();
      this.localAxisYA.normalize();
      this.localAxisYB.normalize();

      this.localAxisZA.crossVectors(this.localAxisXA, this.localAxisYA);
      this.localAxisZA.normalize();
      constraintRotationA.setColumns(this.localAxisXA, this.localAxisYA, this.localAxisZA);
      constraintQuaternionA.fromMat3(constraintRotationA);

      this.localAxisZB.crossVectors(this.localAxisXB, this.localAxisYB);
      this.localAxisZB.normalize();
      constraintRotationB.setColumns(this.localAxisXB, this.localAxisYB, this.localAxisZB);
      constraintQuaternionB.fromMat3(constraintRotationB);

      constraintQuaternionA.conjugateQuat(constraintQuaternionA);
      out.multiplyQuats(constraintQuaternionB, constraintQuaternionA);
    }
  }

  computeLocalPositions(): void {
    if (this.referenceFrame === ReferenceFrame.local) {
      this.localPositionA.copy(this.positionA);
      this.localPositionB.copy(this.positionB);
    } else {
      const inverseMassA = this.bodyA!.inverseMass;
      const inverseMassB = this.bodyB!.inverseMass;
      const totalInverseMass = inverseMassA + inverseMassB;

      // case: at least one body is dynamic
      if (totalInverseMass !== 0) {
        anchor.scaleVector(this.bodyA!.computedCenterOfMassPosition, inverseMassA);
        anchor.addScaledToVector(anchor, this.bodyB!.computedCenterOfMassPosition, inverseMassB);
        anchor.scaleVector(anchor, 1 / totalInverseMass);
      }
      // case: both bodies are static
      else {
        anchor.copy(this.bodyA!.computedCenterOfMassPosition);
      }

      // store local positions

      transformWorldToLocalA.fromInverseRotationAndTranslation(
        this.bodyA!.orientation,
        this.bodyA!.computedCenterOfMassPosition
      );
      transformWorldToLocalB.fromInverseRotationAndTranslation(
        this.bodyB!.orientation,
        this.bodyB!.computedCenterOfMassPosition
      );

      this.localPositionA.transformVectorFromMat4(anchor, transformWorldToLocalA);
      this.localPositionB.transformVectorFromMat4(anchor, transformWorldToLocalB);

      // correct the inverse initial rotation from body A to body B

      inverseRotationB.conjugateQuat(this.bodyB!.orientation);

      this.inverseInitialRotationAToB.multiplyQuats(inverseRotationB, this.inverseInitialRotationAToB);
      this.inverseInitialRotationAToB.multiplyQuats(this.inverseInitialRotationAToB, this.bodyA!.orientation);
    }
  }

  initVelocityConstraint(deltaTimeSeconds: number): void {
    if (!this.isEnabled) {
      return;
    }
    this.setComponentData();
    this.translationComponent.setup(this.localPositionA, this.localPositionB);
    this.rotationComponent.setup();
  }

  warmStart(deltaTimeSeconds: number, warmStartImpulseRatio: number): void {
    if (!this.isEnabled) {
      return;
    }
    this.setComponentData();
    this.translationComponent.warmStart(warmStartImpulseRatio);
    this.rotationComponent.warmStart(warmStartImpulseRatio);
  }

  solveVelocityConstraint(deltaTimeSeconds: number): void {
    if (!this.isEnabled) {
      return;
    }
    this.setComponentData();
    this.translationComponent.solveVelocity();
    this.rotationComponent.solveVelocity();
  }

  solvePositionConstraint(deltaTimeSeconds: number): void {
    if (!this.isEnabled) {
      return;
    }
    this.setComponentData();
    this.translationComponent.setup(this.localPositionA, this.localPositionB);
    this.translationComponent.solvePosition();
    this.rotationComponent.setup();
    this.rotationComponent.solvePosition(this.inverseInitialRotationAToB);
  }

  setComponentData(): void {
    // @ts-ignore
    this.world = this.bodyA!.world;
    // @ts-ignore
    this.translationComponent.world = this.bodyA!.world;
    // @ts-ignore
    this.rotationComponent.world = this.bodyA!.world;
    this.translationComponent.bodyA = this.bodyA!;
    this.translationComponent.bodyB = this.bodyB!;
    this.rotationComponent.bodyA = this.bodyA!;
    this.rotationComponent.bodyB = this.bodyB!;
  }
}

const oldCreate = FixedConstraint.create;
FixedConstraint.create = function () {
  const constraint = oldCreate.apply(this, arguments as any);
  constraint.setComponentData();
  constraint.getInverseInitialRotationAToB(constraint.inverseInitialRotationAToB);
  constraint.computeLocalPositions();
  constraint.deactivate();
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyA!);
  constraint.world.sleepModule.wakeBodyUp(constraint.bodyB!);
  return constraint;
};
