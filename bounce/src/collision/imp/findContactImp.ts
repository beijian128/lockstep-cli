import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";
import { MprResult, MprStatus } from "../mpr/mpr";
import { MinkowskiDifference } from "./MinkowskiDifference";
import { finalizeImpResult } from "./finalizeImpResult";
import { ImpResult, ImpStatus } from "./imp";
import { incrementalMinimumDistanceExploreDirection } from "./incrementalMinimumDistanceExploreDirection";

const support = /*@__PURE__*/ MinkowskiDifference.create();
const d = /*@__PURE__*/ Vec3.create();
const v1 = /*@__PURE__*/ Vec3.create();
const v2 = /*@__PURE__*/ Vec3.create();
const v3 = /*@__PURE__*/ Vec3.create();
const v1_dir_in_support = /*@__PURE__*/ Vec3.create();
const v2_dir_in_support = /*@__PURE__*/ Vec3.create();
const v3_dir_in_support = /*@__PURE__*/ Vec3.create();
const new_d = /*@__PURE__*/ Vec3.create();
const prev_direction = /*@__PURE__*/ Vec3.create();
const direction_difference = /*@__PURE__*/ Vec3.create();
const prev_bounds: [number, number] = [0, 0];
const bounds: [number, number] = [0, 0];
const mprResult = /*@__PURE__*/ new MprResult();

export function findContactImp(
  refine_data: ImpResult,
  shapeA: SupportShape,
  shapeB: SupportShape,
  init_direction: Vec3,
  max_iteration: number,
  tolerance: number,
  return_on_subroutine_converge: boolean
): void {
  // resetMprResult(mprResult);
  d.copy(init_direction);
  // #v-ifdef DEV
  assert(d.isUnitVector(), "d must be a unit vector");
  // #v-endif

  // The main loop
  prev_direction.copy(init_direction);
  prev_bounds[0] = -1;
  prev_bounds[1] = -1;
  for (let outer_iteration = 0; outer_iteration < max_iteration; outer_iteration++) {
    // Invoke subroutine
    bounds[0] = 0;
    bounds[1] = 0;
    const portal_valid = outer_iteration >= 1;
    incrementalMinimumDistanceExploreDirection(
      mprResult,
      shapeA,
      shapeB,
      d,
      v1,
      v2,
      v3,
      v1_dir_in_support,
      v2_dir_in_support,
      v3_dir_in_support,
      bounds,
      new_d,
      portal_valid,
      max_iteration,
      tolerance
    );

    // Update the output
    switch (mprResult.status) {
      case MprStatus.NewDirection: {
        d.copy(new_d);
        break;
      }

      case MprStatus.SubroutineConverge: {
        // directly return without further checking
        if (return_on_subroutine_converge) {
          finalizeImpResult(
            refine_data,
            shapeA,
            shapeB,
            d,
            v1,
            v2,
            v3,
            v1_dir_in_support,
            v2_dir_in_support,
            v3_dir_in_support,
            new_d,
            bounds
          );
          refine_data.status = ImpStatus.OK;
          return;
        }

        // Prev-data is valid, use that to check the convergence
        if (outer_iteration >= 1) {
          // #v-ifdef DEV
          assert(prev_bounds[0] >= 0, "prev_bounds[0] must be valid");
          assert(prev_bounds[1] >= 0, "prev_bounds[1] must be valid");
          // #v-endif
          if (Math.abs(bounds[1] - prev_bounds[1]) <= tolerance) {
            // Done as not much improvement
            finalizeImpResult(
              refine_data,
              shapeA,
              shapeB,
              d,
              v1,
              v2,
              v3,
              v1_dir_in_support,
              v2_dir_in_support,
              v3_dir_in_support,
              new_d,
              bounds
            );
            refine_data.status = ImpStatus.OK;
            return;
          }
        }

        // Check direction
        const check_direction_termination = true;
        const direction_tolerance = 1e-3;
        direction_difference.subtractVectors(new_d, prev_direction);
        if (check_direction_termination && direction_difference.length() < direction_tolerance) {
          finalizeImpResult(
            refine_data,
            shapeA,
            shapeB,
            d,
            v1,
            v2,
            v3,
            v1_dir_in_support,
            v2_dir_in_support,
            v3_dir_in_support,
            new_d,
            bounds
          );
          refine_data.status = ImpStatus.OK;
          return;
        }

        // Move to next, as the subroutine converge
        // The portal can be rather small here
        // portal_valid = false;
        d.copy(new_d);
        break;
      }

      case MprStatus.Degenerated: {
        // Done on degenerate
        refine_data.minimum_penetration = bounds[1];
        refine_data.penetration_direction.copy(new_d);
        support.getSupportPointOnMinkowskiDifference(shapeA, shapeB, new_d);
        refine_data.worldContactPointA.copy(support.pointA);
        refine_data.worldContactPointB.copy(support.pointB);
        refine_data.status = ImpStatus.OK;
        return;
      }

      case MprStatus.FailedNoIntersect: {
        refine_data.status = ImpStatus.FailedNoIntersect;
        return;
      }

      default:
        refine_data.status = ImpStatus.Failed;
        return;
    }

    // Move to next iteration, book keeping
    prev_direction.copy(new_d);
    prev_bounds[0] = bounds[0];
    prev_bounds[1] = bounds[1];
  }

  // Too many iterations
  finalizeImpResult(
    refine_data,
    shapeA,
    shapeB,
    d,
    v1,
    v2,
    v3,
    v1_dir_in_support,
    v2_dir_in_support,
    v3_dir_in_support,
    prev_direction,
    prev_bounds
  );
  refine_data.status = ImpStatus.IterationLimit;
  return;
}
