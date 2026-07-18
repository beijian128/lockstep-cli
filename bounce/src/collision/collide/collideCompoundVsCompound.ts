import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide";
import { CompoundShape } from "../../shape/CompoundShape";
import { collideConvexVsConvex } from "./collideConvexVsConvex";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../../shape/Shape";

const transformSubShapeToA = /*@__PURE__*/ Isometry.create();
const transformSubShapeAToWorld = /*@__PURE__*/ Isometry.create();

const transformSubShapeToB = /*@__PURE__*/ Isometry.create();
const transformSubShapeBToWorld = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideCompoundVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: CompoundShape,
  shapeB: CompoundShape,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
): void {
  let indexA = 0;
  for (const { shape: subShapeA, transform: transformA } of shapeA.shapes) {
    transformSubShapeToA.fromRotationAndTranslation(transformA.rotation, transformA.position);
    transformSubShapeAToWorld.matrix.multiplyMatrices(isometryA.matrix, transformSubShapeToA.matrix);

    let indexB = 0;
    for (const { shape: subShapeB, transform: transformB } of shapeB.shapes) {
      transformSubShapeToB.fromRotationAndTranslation(transformB.rotation, transformB.position);
      transformSubShapeBToWorld.matrix.multiplyMatrices(isometryB.matrix, transformSubShapeToB.matrix);

      collideConvexVsConvex(
        penetrationDepthModule,
        collector,
        subShapeA as ConvexShape,
        subShapeB as ConvexShape,
        transformSubShapeAToWorld,
        transformSubShapeBToWorld,
        settings,
        bodyA,
        bodyB,
        initialDirection,
        indexA,
        indexB
      );

      indexB++;
    }
    indexA++;
  }
}
