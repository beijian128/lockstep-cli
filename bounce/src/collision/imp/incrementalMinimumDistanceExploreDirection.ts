import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";
import { findPortal } from "../mpr/findPortal";
import { FindPortalResult, FindPortalStatus, MprResult, MprStatus } from "../mpr/mpr";
import { updatePortal } from "../mpr/updatePortal";
import { MinkowskiDifference } from "./MinkowskiDifference";
import { computeExploredDistanceLowerUpperBound } from "./computeExploredDistanceLowerUpperBound";

const support = /*@__PURE__*/ MinkowskiDifference.create();
const d = /*@__PURE__*/ Vec3.create();
const v0 = /*@__PURE__*/ Vec3.create();
const v0_scaled = /*@__PURE__*/ Vec3.create();
const init_support_dir = /*@__PURE__*/ Vec3.create();
const init_support = /*@__PURE__*/ Vec3.create();
const v123_normal = /*@__PURE__*/ Vec3.create();
const v4 = /*@__PURE__*/ Vec3.create();
const v12 = /*@__PURE__*/ Vec3.create();
const v13 = /*@__PURE__*/ Vec3.create();

const findPortalResult = /*@__PURE__*/ new FindPortalResult();

export function incrementalMinimumDistanceExploreDirection(
  result: MprResult,
  shapeA: SupportShape,
  shapeB: SupportShape,
  direction_to_explore: Vec3,
  v1: Vec3,
  v2: Vec3,
  v3: Vec3,
  v1_dir_in_support: Vec3,
  v2_dir_in_support: Vec3,
  v3_dir_in_support: Vec3,
  bounds: [number, number],
  new_direction: Vec3,
  v123_valid: boolean,
  max_iterations: number,
  tolerance: number
): void {
  // resetFindPortalResult(findPortalResult);

  d.normalizeVector(direction_to_explore);
  v0.negateVector(d);

  // Compute the upper bound
  init_support_dir.copy(d);
  support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, init_support_dir);
  init_support.copy(support.point);

  // No intersect case
  if (support.isOriginBeyondSupportPoint) {
    result.status = MprStatus.FailedNoIntersect;
    return;
  }

  // Do we need to re-init v123
  const reinit_v123 = !v123_valid;

  // Init v1, v2 and v3
  if (reinit_v123) {
    v1_dir_in_support.copy(d);
    v1.copy(init_support);

    v2_dir_in_support.crossVectors(v0, v1);
    v2_dir_in_support.normalizeVector(v2_dir_in_support);
    // o_to_v0 and o_to_v1 can be co-linear, check it
    // Note that v0 MUST have norm one
    if (v2_dir_in_support.absNorm() <= v1.absNorm() * tolerance) {
      // Refer to the note in RunIntersect
      bounds[0] = v1.dot(d);
      bounds[1] = bounds[0];
      new_direction.copy(d);
      result.status = MprStatus.Degenerated;
      return;
    }

    support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v2_dir_in_support);
    v2.copy(support.point);
    if (support.isOriginBeyondSupportPoint) {
      result.status = MprStatus.FailedNoIntersect;
      return;
    }

    // it is better to form portal faces to be oriented "outside" origin
    // Here O must be an interior point in penetration query
    v3_dir_in_support.crossVectors(v1, v2);
    v3_dir_in_support.normalizeVector(v3_dir_in_support);
    if (v3_dir_in_support.dot(v0) < 0) {
      // swap v1/v2
      v1.swap(v2);
      v1_dir_in_support.swap(v2_dir_in_support);
      v3_dir_in_support.negateVector(v3_dir_in_support);
    }

    support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v3_dir_in_support);
    v3.copy(support.point);
    if (support.isOriginBeyondSupportPoint) {
      result.status = MprStatus.FailedNoIntersect;
      return;
    }
  }

  // Scale the v0 to the max of v1/v2/v3
  // #v-ifdef DEV
  assert(v0.isUnitVector(), "v0 must be a unit vector");
  // #v-endif
  v0_scaled.copy(v0);
  const v1_squared_norm = v1.squaredLength();
  const v2_squared_norm = v2.squaredLength();
  const v3_squared_norm = v3.squaredLength();
  const max_squared_norm = Math.max(v1_squared_norm, v2_squared_norm, v3_squared_norm);
  v0_scaled.scaleVector(v0_scaled, Math.sqrt(max_squared_norm));

  // the loop to find the portal
  findPortal(
    findPortalResult,
    shapeA,
    shapeB,
    v0_scaled,
    v1,
    v2,
    v3,
    v1_dir_in_support,
    v2_dir_in_support,
    v3_dir_in_support,
    max_iterations
  );

  switch (findPortalResult.status) {
    case FindPortalStatus.IterationLimit: {
      result.status = MprStatus.Failed;
      return;
    }

    case FindPortalStatus.DetectSeperated: {
      result.status = MprStatus.FailedNoIntersect;
      return;
    }

    default: {
      // #v-ifdef DEV
      assert(findPortalResult.status === FindPortalStatus.PortalFound, "Expecting portal found");
      // #v-endif
    }
  }

  // portal refinement
  let portal_refinement_iteration = 0;
  while (portal_refinement_iteration < max_iterations) {
    // Update iteration data
    portal_refinement_iteration++;

    // Compute the normal
    // The v123_normal must be oriented in the same side with O
    v12.subtractVectors(v2, v1);
    v13.subtractVectors(v3, v1);
    v123_normal.crossVectors(v12, v13);
    v123_normal.normalizeVector(v123_normal);
    if (v123_normal.dot(d) < 0) {
      v2.swap(v3);
      v2_dir_in_support.swap(v3_dir_in_support);
      v123_normal.negateVector(v123_normal);
    }

    // A new point v4 on that direction
    // v123_normal would be normalized in computeShapeSupport
    support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, v123_normal);
    v4.copy(support.point);
    const distance_ub_on_new_supporting_plane = v4.dot(v123_normal);
    // #v-ifdef DEV
    assert(v123_normal.isUnitVector(), "Expecting v123_normal to be unit vector");
    // #v-endif
    if (support.isOriginBeyondSupportPoint) {
      result.status = MprStatus.FailedNoIntersect;
      return;
    }

    // Compute some distance
    const v1_dot_v123_normal = v1.dot(v123_normal);
    const v4_dot_v123_normal = v4.dot(v123_normal);
    const v1_v4_distance_on_n123 = v4_dot_v123_normal - v1_dot_v123_normal;
    computeExploredDistanceLowerUpperBound(bounds, d, v1, v2, v3, v123_normal, v1_dot_v123_normal, v4_dot_v123_normal);

    // compute the shortcut
    if (bounds[0] > distance_ub_on_new_supporting_plane + tolerance) {
      new_direction.copy(v123_normal);
      result.status = MprStatus.NewDirection;
      return;
    }

    // Separation plane very close to the new (candidate) portal
    // Note that v123_normal is normalized
    // We must should stop the subroutine
    if (Math.abs(v1_v4_distance_on_n123) <= tolerance) {
      new_direction.copy(v123_normal);
      result.status = MprStatus.SubroutineConverge;
      return;
    }

    // update the portal
    updatePortal(v0_scaled, v4, v123_normal, v1, v2, v3, v1_dir_in_support, v2_dir_in_support, v3_dir_in_support);
  }

  // Failure
  result.status = MprStatus.Failed;
  return;
}
