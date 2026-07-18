import { Isometry } from "../../math/Isometry";
import { Aabb } from "../../shape/Aabb";
import { HeightMap } from "../../shape/HeightMap";
import { ConvexShape } from "../../shape/Shape";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { BackFaceMode, CollisionCollector, CollisionSettings } from "./collide";
import { HeightMapCollider } from "../HeightMapCollider";
import { Body } from "../../physics/Body";
import { Vec3 } from "../../math/Vec3";

const isometryWorldToB = /*@__PURE__*/ Isometry.create();
const isometryAToB = /*@__PURE__*/ Isometry.create();
const shapeABoundsInBSpace = /*@__PURE__*/ Aabb.create();

const heightMapCollider = /*@__PURE__*/ new HeightMapCollider();

export function collideConvexVsHeightMap(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: ConvexShape,
  shapeB: HeightMap,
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
    shapeA,
    isometryA,
    isometryB,
    settings,
    collector,
    undefined,
    bodyA,
    bodyB
  );

  isometryWorldToB.matrix.invertMatrix(isometryB.matrix);
  isometryAToB.matrix.multiplyMatrices(isometryWorldToB.matrix, isometryA.matrix);
  shapeABoundsInBSpace.copy(shapeA.computedAabb);
  shapeABoundsInBSpace.transform(isometryAToB);
  shapeABoundsInBSpace.expand(settings.maxSeparation);
  heightMapCollider.initialize(shapeABoundsInBSpace, bodyA, bodyB);
  shapeB.walkHeightMap(heightMapCollider);
}
