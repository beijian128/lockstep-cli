import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { Ray } from "../../shape/Ray";
import { Triangle } from "../../shape/Triangle";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector, CastResult } from "./cast";

const localRefs = {
  ioCollector: null!,
  ray: null!,
  body: null!,
  isometry: null!,
} as {
  ioCollector: CastCollector;
  ray: Ray;
  body: Body;
  isometry: Isometry;
};


const result = /*@__PURE__*/ CastResult.create();
const raycasterResult = { fraction: 1.0, hit: false };
const worldIsometry = /*@__PURE__*/ Isometry.create();
const transformedRay = /*@__PURE__*/ Ray.create();

function onHit(triangle: Triangle): boolean {
  result.reset();
  result.hasContact = true;

  raycasterResult.fraction = 1.0;
  raycasterResult.hit = false;
  localRefs.ray.intersectsTriangle(raycasterResult, triangle);

  if (!raycasterResult.hit || raycasterResult.fraction >= localRefs.ioCollector.getEarlyOutFraction()) {
    localRefs.ioCollector.addMiss();
    return false;
  }

  result.hasContact = true;
  result.bodyA = localRefs.body;
  result.fraction = raycasterResult.fraction;
  result.contactPointA
    .copy(transformedRay.direction)
    .scale(raycasterResult.fraction)
    .addVector(transformedRay.origin)
    .transformByMat4(localRefs.isometry.matrix);

  localRefs.ioCollector.earlyOutFraction = raycasterResult.fraction;
  localRefs.ioCollector.addHit(result);
  return false;
}

export function castRayVsTriangleMesh(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inRay: Ray,
  inShape: TriangleMesh,
  isometry: Isometry,
  inScale: number,
  offset: Vec3,
  body: Body,
) {
  ioCollector.reset();
  worldIsometry.matrix.invertMatrix(isometry.matrix);
  transformedRay.copy(inRay).transform(worldIsometry);
  localRefs.ioCollector = ioCollector;
  localRefs.ray = transformedRay;
  localRefs.body = body;
  localRefs.isometry = isometry;
  inShape.bvh!.castRay(onHit, transformedRay);
}
