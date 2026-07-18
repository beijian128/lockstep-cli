import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide";
import { CompoundShape } from "../../shape/CompoundShape";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { collideConvexVsTriangleMesh } from "./collideConvexVsTriangleMesh";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../..";

const transformSubShapeToA = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideCompoundVsTriangleMesh(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: CompoundShape,
  shapeB: TriangleMesh,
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
  for (const { shape, transform } of shapeA.shapes) {
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToA.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryA.matrix, transformSubShapeToA.matrix);

    // collide the shapes. TODO: this should be convex vs convex for now, but may be expanded in the future
    collideConvexVsTriangleMesh(
      penetrationDepthModule,
      collector,
      shape as ConvexShape,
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
