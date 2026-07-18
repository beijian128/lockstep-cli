import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { Aabb } from "../../shape/Aabb";
import { ConvexShape } from "../../shape/Shape";
import { Triangle } from "../../shape/Triangle";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { TriangleCaster } from "../TriangleCaster";
import { CastCollector, CastSettings } from "./cast";

const isometryWorldToB = /*@__PURE__*/ Isometry.create();
const isometryAToB = /*@__PURE__*/ Isometry.create();
const boundsA = /*@__PURE__*/ Aabb.create();
const transformedDisplacement = /*@__PURE__*/ Vec3.create();
const triangleCaster = /*@__PURE__*/ new TriangleCaster();

function onHit(triangle: Triangle) {
  triangleCaster.cast(triangle, triangle.activeEdges, triangle.subShapeId, triangleCaster.bodyA, triangleCaster.bodyB);
  return false;
}

export function castConvexVsTriangleMesh(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexShape,
  inShapeB: TriangleMesh,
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
  triangleCaster.initialize(
    inSettings,
    ioCollector,
    inShapeA,
    isometryA,
    isometryB,
    displacement,
    offset,
    bodyA,
    bodyB
  );
  isometryWorldToB.matrix.invertMatrix(isometryB.matrix);
  isometryAToB.matrix.multiplyMatrices(isometryWorldToB.matrix, isometryA.matrix);
  boundsA.copy(inShapeA.computedAabb);
  boundsA.transform(isometryAToB);
  isometryWorldToB.matrix.multiply3x3(transformedDisplacement, displacement);
  inShapeB.bvh!.castAabb(onHit, boundsA, transformedDisplacement);
}
