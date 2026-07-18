import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide";
import { ConvexWithcomputeSupportShape } from "../../shape/Convex";
import { CompoundShape } from "../../shape/CompoundShape";
import { collideConvexVsConvex } from "./collideConvexVsConvex";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../../shape/Shape";
import { BasicTransform } from "../../math/BasicTransform";

const transformSubShapeToA = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideCompoundVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: CompoundShape,
  shapeB: ConvexWithcomputeSupportShape,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
): void {
  let index = 0;
  for (const shapeObj of shapeA.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToA.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryA.matrix, transformSubShapeToA.matrix);

    // collide the shapes. TODO: this should be convex vs convex for now, but may be expanded in the future
    collideConvexVsConvex(
      penetrationDepthModule,
      collector,
      shape,
      shapeB,
      transformSubShapeToWorld,
      isometryB,
      settings,
      bodyA,
      bodyB,
      initialDirection,
      index,
      0
    );

    index++;
  }
}
