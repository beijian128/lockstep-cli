import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide";
import { CompoundShape } from "../../shape/CompoundShape";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { collideTriangleMeshVsConvex } from "./collideTriangleMeshVsConvex";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../..";

const transformSubShapeToB = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideTriangleMeshVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: TriangleMesh,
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
  for (const { shape, transform } of shapeB.shapes) {
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToB.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryB.matrix, transformSubShapeToB.matrix);

    // collide the shapes. TODO: this should be convex vs convex for now, but may be expanded in the future
    collideTriangleMeshVsConvex(
      penetrationDepthModule,
      collector,
      shapeA,
      shape as ConvexShape,
      isometryA,
      transformSubShapeToWorld,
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
