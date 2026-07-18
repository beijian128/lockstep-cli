import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";
import { MinkowskiDifference } from "./MinkowskiDifference";
import { ImpResult } from "./imp";

const d = /*@__PURE__*/ Vec3.create();
const support1 = /*@__PURE__*/ MinkowskiDifference.create();
const support2 = /*@__PURE__*/ MinkowskiDifference.create();
const support3 = /*@__PURE__*/ MinkowskiDifference.create();
const o_projected = /*@__PURE__*/ Vec3.create();
const v1_to_v2 = /*@__PURE__*/ Vec3.create();
const v1_to_v3 = /*@__PURE__*/ Vec3.create();
const s1s2s3_plane_normal = /*@__PURE__*/ Vec3.create();
const o_projected_to_v1 = /*@__PURE__*/ Vec3.create();
const cross_v1_to_v3_o_projected_to_v1 = /*@__PURE__*/ Vec3.create();
const cross_v1_to_v2_o_projected_to_v1 = /*@__PURE__*/ Vec3.create();

export function finalizeImpResult(
  penetration_data: ImpResult,
  shapeA: SupportShape,
  shapeB: SupportShape,
  ray_direction: Vec3,
  v1: Vec3,
  v2: Vec3,
  v3: Vec3,
  v1_dir: Vec3,
  v2_dir: Vec3,
  v3_dir: Vec3,
  v123_normal: Vec3,
  [distance_lb, distance_ub]: [number, number]
): void {
  support1.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v1_dir);
  support2.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v2_dir);
  support3.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v3_dir);
  v1.copy(support1.point);
  v2.copy(support2.point);
  v3.copy(support3.point);

  d.copy(ray_direction);
  penetration_data.minimum_penetration = distance_ub;
  penetration_data.penetration_direction.copy(d);

  // Point in triangle distance is just lb
  // #v-ifdef DEV
  assert(Math.abs(d.dot(v123_normal)) > 0, "d and v123_normal must be in same direction");
  // #v-endif
  o_projected.scaleVector(d, distance_lb);
  v1_to_v2.subtractVectors(v2, v1);
  v1_to_v3.subtractVectors(v3, v1);
  s1s2s3_plane_normal.crossVectors(v1_to_v2, v1_to_v3);
  const area = s1s2s3_plane_normal.length();
  o_projected_to_v1.subtractVectors(v1, o_projected);
  cross_v1_to_v3_o_projected_to_v1.crossVectors(v1_to_v3, o_projected_to_v1);
  cross_v1_to_v2_o_projected_to_v1.crossVectors(v1_to_v2, o_projected_to_v1);
  const s2_weight = cross_v1_to_v3_o_projected_to_v1.length() / area;
  const s3_weight = cross_v1_to_v2_o_projected_to_v1.length() / area;
  const s1_weight = 1 - s2_weight - s3_weight;

  penetration_data.worldContactPointA.zero();
  penetration_data.worldContactPointA.addScaled(support1.pointA, s1_weight);
  penetration_data.worldContactPointA.addScaled(support2.pointA, s2_weight);
  penetration_data.worldContactPointA.addScaled(support3.pointA, s3_weight);

  penetration_data.worldContactPointB.zero();
  penetration_data.worldContactPointB.addScaled(support1.pointB, s1_weight);
  penetration_data.worldContactPointB.addScaled(support2.pointB, s2_weight);
  penetration_data.worldContactPointB.addScaled(support3.pointB, s3_weight);
}
