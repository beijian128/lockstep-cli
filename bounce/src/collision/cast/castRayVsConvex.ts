import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { ConvexWithcomputeSupportShape, SupportMode } from "../../shape/Convex";
import { Ray } from "../../shape/Ray";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector, CastResult } from "./cast";

const result = /*@__PURE__*/ CastResult.create();
const raycast = { fraction: 0 };
const transformedRay = /*@__PURE__*/ Ray.create();
const worldIsometry = /*@__PURE__*/ Isometry.create();

export function castRayVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inRay: Ray,
  inShape: ConvexWithcomputeSupportShape,
  isometry: Isometry,
  inScale: number,
  offset: Vec3,
  body: Body,
) {
  const convexB = inShape.computeSupportShape(SupportMode.IncludeConvexRadius, 1);
  raycast.fraction = ioCollector.getEarlyOutFraction();
  worldIsometry.matrix.invertMatrix(isometry.matrix);
  transformedRay.copy(inRay).transform(worldIsometry);
  transformedRay.direction.scale(transformedRay.length);
  const hitFound = penetrationDepthModule.gjkModule.castRay(
    transformedRay.origin,
    transformedRay.direction,
    1e-3,
    convexB,
    raycast
  );
  if (hitFound) {
    result.hasContact = true;
    result.bodyA = body;
    result.fraction = raycast.fraction;
    result.contactPointA
      .copy(transformedRay.direction)
      .scale(raycast.fraction)
      .addVector(transformedRay.origin)
      .transformByMat4(isometry.matrix);

    ioCollector.addHit(result);
  } else {
    ioCollector.addMiss();
  }
}
