import { Isometry } from "../../math/Isometry";
import { Mat3 } from "../../math/Mat3";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { Aabb } from "../../shape/Aabb";
import { HeightMap } from "../../shape/HeightMap";
import { Ray } from "../../shape/Ray";
import { ConvexShape } from "../../shape/Shape";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { HeightMapCaster } from "../HeightMapCaster";
import { TriangleCaster } from "../TriangleCaster";
import { CastCollector, CastSettings } from "./cast";

const isometryWorldToB = /*@__PURE__*/ Isometry.create();
const isometryAToB = /*@__PURE__*/ Isometry.create();
const shapeABoundsInBSpace = /*@__PURE__*/ Aabb.create();
const displacementAInBSpace = /*@__PURE__*/ Vec3.create();
const rotateWorldToB = /*@__PURE__*/ Mat3.create();
const ray = /*@__PURE__*/ Ray.create();
const halfExtents = /*@__PURE__*/ Vec3.create();
const heightMapCaster = /*@__PURE__*/ new HeightMapCaster(new TriangleCaster());

export function castConvexVsHeightMap(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexShape,
  inShapeB: HeightMap,
  isometryA: Isometry,
  isometryB: Isometry,
  inScaleA: number,
  inScaleB: number,
  displacement: Vec3,
  offset: Vec3,
  inSettings: CastSettings,
  preferredNormalBDirection?: Vec3,
  bodyA: Body | null = null,
  bodyB: Body | null = null
): void {
  heightMapCaster.triangleCaster.initialize(
    inSettings,
    ioCollector,
    inShapeA,
    isometryA,
    isometryB,
    displacement,
    offset
  );

  isometryWorldToB.matrix.invertMatrix(isometryB.matrix);

  // a to world -> world to b
  isometryAToB.matrix.multiplyMatrices(isometryA.matrix, isometryWorldToB.matrix);

  shapeABoundsInBSpace.copy(inShapeA.computedAabb);
  shapeABoundsInBSpace.transform(isometryAToB);

  rotateWorldToB.fromMat4(isometryB.matrix);
  displacementAInBSpace.transformVectorFromMat3(displacement, rotateWorldToB);

  // aabb cast is done by the following method
  // 1. shrink the shape aabb by its own extents down to a point
  // 2. expand the block aabb by the extents of the shape aabb
  // 3. cast the point by the displacement against the expanded block aabb (raycast vs aabb test)

  shapeABoundsInBSpace.computeCentroid(ray.origin);
  ray.direction.normalizeVector(displacementAInBSpace);
  ray.length = displacementAInBSpace.length();

  shapeABoundsInBSpace.computeHalfExtents(halfExtents);

  heightMapCaster.initialize(halfExtents, ray, bodyA, bodyB);
  inShapeB.walkHeightMap(heightMapCaster);
}
