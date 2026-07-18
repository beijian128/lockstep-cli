import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";

const d = /*@__PURE__*/ Vec3.create();

export function computeExploredDistanceLowerUpperBound(
  result: [number, number],
  ray_direction: Vec3,
  v1: Vec3,
  v2: Vec3,
  v3: Vec3,
  v123_normal: Vec3,
  o_to_v1_dot_v123_normal: number,
  o_to_v4_dot_v_123_normal: number
): void {
  d.copy(ray_direction);
  // #v-ifdef DEV
  assert(d.isUnitVector(), "d must be a unit vector");
  assert(v123_normal.isUnitVector(), "v123_normal must be a unit vector");
  // #v-endif
  const v123_normal_dot_d = v123_normal.dot(d);
  if (Math.abs(v123_normal_dot_d) <= 0) {
    const o_to_v1_dot_d = v1.dot(d);
    const o_to_v2_dot_d = v2.dot(d);
    const o_to_v3_dot_d = v3.dot(d);
    result[0] = Math.max(o_to_v1_dot_d, o_to_v2_dot_d, o_to_v3_dot_d);
    result[1] = result[0];
    return;
  }

  // The case we can make a division
  result[0] = o_to_v1_dot_v123_normal / v123_normal_dot_d;
  result[1] = o_to_v4_dot_v_123_normal / v123_normal_dot_d;
  // #v-ifdef DEV
  // assert(
  //   result[1] >= result[0],
  //   `upper_bound must be >= lower_bound, got lower bound ${result[0]} and upper bound ${result[1]} instead`
  // );
  // #v-endif
}
