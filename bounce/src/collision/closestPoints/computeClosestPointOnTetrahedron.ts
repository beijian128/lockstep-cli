import { Vec3 } from "../../math/Vec3";
import { Vec4 } from "../../math/Vec4";
import { ClosestPointResult } from "./closestPoints";
import { computeClosestPointOnTriangle } from "./computeClosestPointOnTriangle";
import { isOriginOutsideOfTrianglePlanes } from "./isOriginOutsideOfTrianglePlanes";

const otherResult = /*@__PURE__*/ ClosestPointResult.create();
const originOutOfPlanes = /*@__PURE__*/ Vec4.create();

export function computeClosestPointOnTetrahedron(
  result: ClosestPointResult,
  inA: Vec3,
  inB: Vec3,
  inC: Vec3,
  inD: Vec3,
  mustIncludeD: boolean = false,
  tolerance: number = 1e-5
): void {
  const squaredTolerance = tolerance * tolerance;

  // Taken from: Real-Time Collision Detection - Christer Ericson (Section: Closest Point on Tetrahedron to Point)
  // With p = 0

  // Start out assuming point inside all halfspaces, so closest to itself
  result.pointSet = 0b1111;
  result.point.zero();

  let bestDistanceSquared = Infinity;

  // Determine for each of the faces of the tetrahedron if the origin is in front of the plane
  isOriginOutsideOfTrianglePlanes(originOutOfPlanes, inA, inB, inC, inD, tolerance);

  // If point outside face abc then compute closest point on abc
  if (originOutOfPlanes.x) {
    // OriginOutsideOfPlane(inA, inB, inC, inD)
    if (mustIncludeD) {
      // If the closest point must include D then ABC cannot be closest but the closest point
      // cannot be an interior point either so we return A as closest point
      result.pointSet = 0b0001;
      result.point.copy(inA);
    } else {
      // Test the face normally
      computeClosestPointOnTriangle(result, inA, inB, inC, false, squaredTolerance);
    }
    bestDistanceSquared = result.point.squaredLength();
  }

  // Repeat test for face acd
  if (originOutOfPlanes.y) {
    // OriginOutsideOfPlane(inA, inC, inD, inB)
    otherResult.pointSet = 0;
    otherResult.point.zero();
    computeClosestPointOnTriangle(otherResult, inA, inC, inD, mustIncludeD, squaredTolerance);
    const distanceSquared = otherResult.point.squaredLength();
    if (distanceSquared < bestDistanceSquared) {
      bestDistanceSquared = distanceSquared;
      result.point.copy(otherResult.point);
      result.pointSet = (otherResult.pointSet & 0b0001) + ((otherResult.pointSet & 0b0110) << 1);
    }
  }

  // Repeat test for face adb
  if (originOutOfPlanes.z) {
    // OriginOutsideOfPlane(inA, inD, inB, inC)

    // Keep original vertex order, it doesn't matter if the triangle is facing inward or outward
    // and it improves consistency for GJK which will always add a new vertex D and keep the closest
    // feature from the previous iteration in ABC
    otherResult.pointSet = 0;
    otherResult.point.zero();
    computeClosestPointOnTriangle(otherResult, inA, inB, inD, mustIncludeD, squaredTolerance);
    const distanceSquared = otherResult.point.squaredLength();
    if (distanceSquared < bestDistanceSquared) {
      bestDistanceSquared = distanceSquared;
      result.point.copy(otherResult.point);
      result.pointSet = (otherResult.pointSet & 0b0011) + ((otherResult.pointSet & 0b0100) << 1);
    }
  }

  // Repeat test for face bdc
  if (originOutOfPlanes.w) {
    // OriginOutsideOfPlane(inB, inD, inC, inA)

    // Keep original vertex order, it doesn't matter if the triangle is facing inward or outward
    // and it improves consistency for GJK which will always add a new vertex D and keep the closest
    // feature from the previous iteration in ABC
    otherResult.pointSet = 0;
    otherResult.point.zero();
    computeClosestPointOnTriangle(otherResult, inB, inC, inD, mustIncludeD, squaredTolerance);
    const distanceSquared = otherResult.point.squaredLength();
    if (distanceSquared < bestDistanceSquared) {
      result.point.copy(otherResult.point);
      result.pointSet = otherResult.pointSet << 1;
    }
  }
}
