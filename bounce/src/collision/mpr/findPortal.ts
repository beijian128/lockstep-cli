import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";
import { MinkowskiDifference } from "../imp/MinkowskiDifference";
import { FindPortalResult, FindPortalStatus } from "./mpr";

const dot_eps_ratio = Number.EPSILON; // TODO: this may not be a 1-to-1 substitute for the c++ code: `static constexpr T dot_eps_ratio = std::numeric_limits<T>::epsilon();`

const support = /*@__PURE__*/ MinkowskiDifference.create();
const v0_to_v1 = /*@__PURE__*/ Vec3.create();
const v0_to_v2 = /*@__PURE__*/ Vec3.create();
const v0_to_v3 = /*@__PURE__*/ Vec3.create();
const v031_normal = /*@__PURE__*/ Vec3.create();
const v012_normal = /*@__PURE__*/ Vec3.create();
const v023_normal = /*@__PURE__*/ Vec3.create();
const search_v2_dir = /*@__PURE__*/ Vec3.create();
const search_v3_dir = /*@__PURE__*/ Vec3.create();
const search_v1_dir = /*@__PURE__*/ Vec3.create();

export function findPortal(
  result: FindPortalResult,
  shapeA: SupportShape,
  shapeB: SupportShape,
  v0: Vec3,
  v1: Vec3,
  v2: Vec3,
  v3: Vec3,
  v1_dir_in_support: Vec3,
  v2_dir_in_support: Vec3,
  v3_dir_in_support: Vec3,
  max_iterations: number
): void {
  const v0_abs_norm = v0.absNorm();
  let find_candidate_portal_iteration = 0;

  // The actual loop
  while (true) {
    if (find_candidate_portal_iteration >= max_iterations) {
      result.status = FindPortalStatus.IterationLimit;
      return;
    }

    // update iteration data
    find_candidate_portal_iteration++;
    v0_to_v1.subtractVectors(v1, v0);
    v0_to_v2.subtractVectors(v2, v0);
    v0_to_v3.subtractVectors(v3, v0);

    // update the corresponded vertex
    // these normal are not oriented
    v031_normal.crossVectors(v0_to_v3, v0_to_v1);
    v012_normal.crossVectors(v0_to_v1, v0_to_v2);
    const signed_volume = v0_to_v2.dot(v031_normal);

    // orient it
    if (signed_volume < 0) {
      v2.swap(v3);
      v2_dir_in_support.swap(v3_dir_in_support);
      v0_to_v2.swap(v0_to_v3);

      // something tricky here, note the changing of vectors
      v012_normal.swap(v031_normal);
      v031_normal.negateVector(v031_normal);
      v012_normal.negateVector(v012_normal);
    }

    // case 031
    // #v-ifdef DEV
    assert(v0_to_v2.dot(v031_normal) >= 0, "v0_to_v2 and v031_normal should be in the same direction");
    // #v-endif
    const v031_seperated_v2_and_o = v0.dot(v031_normal) > dot_eps_ratio * v0_abs_norm * v031_normal.absNorm();

    if (v031_seperated_v2_and_o) {
      // Orient the normal towards O
      // #v-ifdef DEV
      assert(v0.dot(v031_normal) > 0, "o_to_v0 and v031_normal should be in the same direction");
      // #v-endif
      search_v2_dir.negateVector(v031_normal);

      // Find a new v2 in that direction
      support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, search_v2_dir);
      v2.copy(support.point);
      v2_dir_in_support.copy(search_v2_dir);

      // Miss detection
      if (support.isOriginBeyondSupportPoint) {
        result.status = FindPortalStatus.DetectSeperated;
        return;
      }

      continue;
    }

    // case 012
    // #v-ifdef DEV
    assert(v0_to_v3.dot(v012_normal) >= 0, "v0_to_v3 and v012_normal should be in the same direction");
    // #v-endif
    const v012_seperated_v3_and_o = v0.dot(v012_normal) > dot_eps_ratio * v0_abs_norm * v012_normal.absNorm();

    if (v012_seperated_v3_and_o) {
      // Orient the normal towards O
      // #v-ifdef DEV
      assert(v0.dot(v012_normal) > 0, "o_to_v0 and v012_normal should be in the same direction");
      // #v-endif
      search_v3_dir.negateVector(v012_normal);

      // Find a new v3 in that direction
      support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, search_v3_dir);
      v3.copy(support.point);
      v3_dir_in_support.copy(search_v3_dir);

      // Miss detection
      if (support.isOriginBeyondSupportPoint) {
        result.status = FindPortalStatus.DetectSeperated;
        return;
      }

      continue;
    }

    // case 023
    v023_normal.crossVectors(v0_to_v2, v0_to_v3); // this must be done after orienting
    // #v-ifdef DEV
    assert(v0_to_v1.dot(v023_normal) >= 0, "v0_to_v1 and v023_normal should be in the same direction");
    // #v-endif
    const v023_seperated_v1_and_o = v0.dot(v023_normal) > dot_eps_ratio * v0_abs_norm * v023_normal.absNorm();
    if (v023_seperated_v1_and_o) {
      // Orient the normal towards O
      // #v-ifdef DEV
      assert(v0.dot(v023_normal) > 0, "o_to_v0 and v023_normal should be in the same direction");
      // #v-endif
      search_v1_dir.negateVector(v023_normal);

      // Find a new v1 in that direction
      support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, search_v1_dir);
      v1.copy(support.point);
      v1_dir_in_support.copy(search_v1_dir);

      // Miss detection
      if (support.isOriginBeyondSupportPoint) {
        result.status = FindPortalStatus.DetectSeperated;
        return;
      }

      continue;
    }

    // no seperation found, we're done
    result.status = FindPortalStatus.PortalFound;
    return;
  }
}
