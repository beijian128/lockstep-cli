import { Isometry } from "../../math/Isometry";
import { Aabb } from "../../shape/Aabb";
import { ConvexShape } from "../../shape/Shape";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { ActiveEdgeMode, BackFaceMode, CollectFacesMode, CollisionCollector, CollisionSettings } from "./collide";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { Triangle } from "../../shape/Triangle";
import { TriangleCollider2 } from "../TriangleCollider2";
import { Body } from "../../physics/Body";
import { Vec3 } from "../../math/Vec3";

const isometryWorldToB = /*@__PURE__*/ Isometry.create();
const isometryAToB = /*@__PURE__*/ Isometry.create();
const shapeABoundsInBSpace = /*@__PURE__*/ Aabb.create();
const triangleCollider = /*@__PURE__*/ new TriangleCollider2();

function onHit(triangle: Triangle): boolean {
  triangleCollider.collide(triangle, triangle.activeEdges, triangle.subShapeId, undefined, undefined, false);
  return false;
}

export function collideConvexVsTriangleMesh(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: ConvexShape,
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
  // TODO: don't hardcode this option
  settings.backFaceMode = BackFaceMode.IgnoreBackFaces;
  settings.collectFacesMode = CollectFacesMode.CollectFaces;
  settings.activeEdgeMode = ActiveEdgeMode.CollideWithAll;

  triangleCollider.initialize(
    penetrationDepthModule,
    shapeA,
    isometryA,
    isometryB,
    settings,
    collector,
    subShapeIdA,
    bodyA,
    bodyB
  );
  isometryWorldToB.matrix.invertMatrix(isometryB.matrix);
  isometryAToB.matrix.multiplyMatrices(isometryWorldToB.matrix, isometryA.matrix);
  shapeABoundsInBSpace.copy(shapeA.computedAabb);
  shapeABoundsInBSpace.transform(isometryAToB);
  shapeABoundsInBSpace.expand(settings.maxSeparation);
  shapeB.bvh!.intersectAabb(onHit, shapeABoundsInBSpace);
}
