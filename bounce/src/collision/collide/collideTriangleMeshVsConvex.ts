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

const isometryWorldToA = /*@__PURE__*/ Isometry.create();
const isometryBToA = /*@__PURE__*/ Isometry.create();
const shapeBBoundsInASpace = /*@__PURE__*/ Aabb.create();
const triangleCollider = /*@__PURE__*/ new TriangleCollider2();

function onHit(triangle: Triangle): boolean {
  triangleCollider.collide(triangle, triangle.activeEdges, triangle.subShapeId, undefined, undefined, true);
  return false;
}

export function collideTriangleMeshVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: TriangleMesh,
  shapeB: ConvexShape,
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
    shapeB,
    isometryB,
    isometryA,
    settings,
    collector,
    subShapeIdB,
    bodyB,
    bodyA
  );
  isometryWorldToA.matrix.invertMatrix(isometryA.matrix);
  isometryBToA.matrix.multiplyMatrices(isometryWorldToA.matrix, isometryB.matrix);
  shapeBBoundsInASpace.copy(shapeB.computedAabb);
  shapeBBoundsInASpace.transform(isometryBToA);
  shapeBBoundsInASpace.expand(settings.maxSeparation);
  shapeA.bvh!.intersectAabb(onHit, shapeBBoundsInASpace);
}
