import { Vec3 } from "../../math/Vec3";
import { BarycentricCoordinatesResult, ClosestPointResult } from "./closestPoints";
import { computeBarycentricCoordinates2d } from "./computeBarycentricCoordinates2d";

const barycentric = /*@__PURE__*/ BarycentricCoordinatesResult.create();

export function computeClosestPointOnLine(
  outClosestPoints: ClosestPointResult,
  a: Vec3,
  b: Vec3,
  squaredTolerance: number = 1e-10
) {
  computeBarycentricCoordinates2d(barycentric, a, b, squaredTolerance);

  if (barycentric.v <= 0.0) {
    // a is closest point
    outClosestPoints.point.copy(a);
    outClosestPoints.pointSet = 0b0001;
  } else if (barycentric.u <= 0.0) {
    // b is closest point
    outClosestPoints.point.copy(b);
    outClosestPoints.pointSet = 0b0010;
  } else {
    // Closest point lies on line ab
    outClosestPoints.point.zero();
    outClosestPoints.point.addScaled(a, barycentric.u);
    outClosestPoints.point.addScaled(b, barycentric.v);
    outClosestPoints.pointSet = 0b0011;
  }
}
