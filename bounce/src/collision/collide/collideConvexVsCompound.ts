import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide";
import { CompoundShape } from "../../shape/CompoundShape";
import { collideConvexVsConvex } from "./collideConvexVsConvex";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../../shape/Shape";

const transformSubShapeBToB = /*@__PURE__*/ Isometry.create();
const transformSubShapeBToWorld = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideConvexVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: ConvexShape,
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
  // throw new Error("Not implemented");

  let index = 0;
  for (const { shape: subShapeB, transform } of shapeB.shapes) {
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeBToB.fromRotationAndTranslation(rotation, translation);
    transformSubShapeBToWorld.matrix.multiplyMatrices(isometryB.matrix, transformSubShapeBToB.matrix);

    // collide the shapes. TODO: this should be convex vs convex for now, but may be expanded in the future
    collideConvexVsConvex(
      penetrationDepthModule,
      collector,
      shapeA,
      subShapeB as ConvexShape,
      isometryA,
      transformSubShapeBToWorld,
      settings,
      bodyA,
      bodyB,
      initialDirection,
      0,
      index
    );

    index++;
  }
}
