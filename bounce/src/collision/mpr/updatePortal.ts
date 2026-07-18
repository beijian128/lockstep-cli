import { Vec3 } from "../../math/Vec3";

const v0_v4_o_normal = /*@__PURE__*/ Vec3.create();

export function updatePortal(
  v0: Vec3,
  v4: Vec3,
  v123_normal: Vec3,
  v1: Vec3,
  v2: Vec3,
  v3: Vec3,
  v1_dir_in_support: Vec3,
  v2_dir_in_support: Vec3,
  v3_dir_in_support: Vec3
): void {
  // v4 must appear in the next portal
  // select two in v1, v2 and v3
  // First do a separation in with plane v0_v4_o
  v0_v4_o_normal.crossVectors(v4, v0);
  let dot = v1.dot(v0_v4_o_normal);
  if (dot > 0) {
    dot = v2.dot(v0_v4_o_normal);
    if (dot > 0) {
      // Discard v1
      v1.copy(v4);
      if (v1_dir_in_support !== undefined) {
        v1_dir_in_support.copy(v123_normal);
      }
    } else {
      // Discard v3
      v3.copy(v4);
      if (v3_dir_in_support !== undefined) {
        v3_dir_in_support.copy(v123_normal);
      }
    }
  } else {
    dot = v3.dot(v0_v4_o_normal);
    if (dot > 0) {
      // Discard v2
      v2.copy(v4);
      if (v2_dir_in_support !== undefined) {
        v2_dir_in_support.copy(v123_normal);
      }
    } else {
      // Discard v1
      v1.copy(v4);
      if (v1_dir_in_support !== undefined) {
        v1_dir_in_support.copy(v123_normal);
      }
    }
  }
}
