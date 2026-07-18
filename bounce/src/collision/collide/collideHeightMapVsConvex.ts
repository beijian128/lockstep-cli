import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Aabb } from "../../shape/Aabb";
import { HeightMap } from "../../shape/HeightMap";
import { ConvexShape } from "../../shape/Shape";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { BackFaceMode, CollisionCollector, CollisionSettings } from "./collide";
import { HeightMapCollider } from "../HeightMapCollider";
import { Body } from "../../physics/Body";

const isometryWorldToA = /*@__PURE__*/ Isometry.create();
const isometryBToA = /*@__PURE__*/ Isometry.create();
const shapeBBoundsInASpace = /*@__PURE__*/ Aabb.create();

const heightMapCollider = /*@__PURE__*/ new HeightMapCollider();

export function collideHeightMapVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: HeightMap,
  shapeB: ConvexShape,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
) {
  // TODO: don't hardcode this option
  settings.backFaceMode = BackFaceMode.CollideWithBackFaces;

  heightMapCollider.triangleCollider.initialize(
    penetrationDepthModule,
    shapeB,
    isometryB,
    isometryA,
    settings,
    collector,
    undefined,
    bodyB,
    bodyA
  );

  isometryWorldToA.matrix.invertMatrix(isometryA.matrix);
  isometryBToA.matrix.multiplyMatrices(isometryWorldToA.matrix, isometryB.matrix);
  shapeBBoundsInASpace.copy(shapeB.computedAabb);
  shapeBBoundsInASpace.transform(isometryBToA);
  shapeBBoundsInASpace.expand(settings.maxSeparation);
  heightMapCollider.initialize(shapeBBoundsInASpace, bodyB, bodyA);
  shapeA.walkHeightMap(heightMapCollider);
}
