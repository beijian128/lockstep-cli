import { Vec3 } from "../../math/Vec3";
import { BarycentricCoordinatesResult } from "./closestPoints";

const ab = /*@__PURE__*/ Vec3.create();

export function computeBarycentricCoordinates2d(
  outBarycentric: BarycentricCoordinatesResult,
  a: Vec3,
  b: Vec3,
  squaredTolerance: number = 1e-10
) {
  ab.subtractVectors(b, a);
  const denominator = ab.squaredLength();
  if (denominator < squaredTolerance) {
    // Degenerate line segment, fallback to points
    if (a.squaredLength() < b.squaredLength()) {
      // A closest
      outBarycentric.u = 1.0;
      outBarycentric.v = 0.0;
    } else {
      // B closest
      outBarycentric.u = 0.0;
      outBarycentric.v = 1.0;
    }
    outBarycentric.isValid = false;
    return;
  } else {
    outBarycentric.v = -a.dot(ab) / denominator;
    outBarycentric.u = 1.0 - outBarycentric.v;
  }
  outBarycentric.isValid = true;
}
