import { Vec3 } from "../../math/Vec3";
import { BarycentricCoordinatesResult } from "./closestPoints";
import { computeBarycentricCoordinates2d } from "./computeBarycentricCoordinates2d";

const ab = /*@__PURE__*/ Vec3.create();
const ac = /*@__PURE__*/ Vec3.create();
const bc = /*@__PURE__*/ Vec3.create();
const otherBarycentric = /*@__PURE__*/ BarycentricCoordinatesResult.create();

export function computeBarycentricCoordinates3d(
  outBarycentric: BarycentricCoordinatesResult,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  squaredTolerance: number = 1e-10
) {
  ab.subtractVectors(b, a);
  ac.subtractVectors(c, a);
  bc.subtractVectors(c, b);

  const d00 = ab.dot(ab);
  const d11 = ac.dot(ac);
  const d22 = bc.dot(bc);

  if (d00 <= d22) {
    // Use v0 and v1 to calculate barycentric coordinates
    const d01 = ab.dot(ac);

    const denominator = d00 * d11 - d01 * d01;
    if (Math.abs(denominator) < 1.0e-12) {
      // Degenerate triangle, return coordinates along longest edge
      if (d00 > d11) {
        computeBarycentricCoordinates2d(otherBarycentric, a, b, squaredTolerance);
        outBarycentric.u = otherBarycentric.u;
        outBarycentric.v = otherBarycentric.v;
        outBarycentric.w = 0.0;
      } else {
        computeBarycentricCoordinates2d(otherBarycentric, a, c, squaredTolerance);
        outBarycentric.u = otherBarycentric.u;
        outBarycentric.w = otherBarycentric.v;
        outBarycentric.v = 0.0;
      }
      outBarycentric.isValid = false;
      return;
    } else {
      const a0 = a.dot(ab);
      const a1 = a.dot(ac);
      outBarycentric.v = (d01 * a1 - d11 * a0) / denominator;
      outBarycentric.w = (d01 * a0 - d00 * a1) / denominator;
      outBarycentric.u = 1.0 - outBarycentric.v - outBarycentric.w;
    }
  } else {
    // Use v1 and v2 to calculate barycentric coordinates
    const d12 = ac.dot(bc);

    const denominator = d11 * d22 - d12 * d12;
    if (Math.abs(denominator) < 1.0e-12) {
      // Degenerate triangle, return coordinates along longest edge
      if (d11 > d22) {
        computeBarycentricCoordinates2d(otherBarycentric, a, c, squaredTolerance);
        outBarycentric.u = otherBarycentric.u;
        outBarycentric.w = otherBarycentric.v;
        outBarycentric.v = 0.0;
      } else {
        computeBarycentricCoordinates2d(otherBarycentric, b, c, squaredTolerance);
        outBarycentric.v = otherBarycentric.u;
        outBarycentric.w = otherBarycentric.v;
        outBarycentric.u = 0.0;
      }
      outBarycentric.isValid = false;
      return;
    } else {
      const c1 = c.dot(ac);
      const c2 = c.dot(bc);
      outBarycentric.u = (d22 * c1 - d12 * c2) / denominator;
      outBarycentric.v = (d11 * c2 - d12 * c1) / denominator;
      outBarycentric.w = 1.0 - outBarycentric.u - outBarycentric.v;
    }
  }
  outBarycentric.isValid = true;
}
