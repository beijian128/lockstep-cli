import { clamp } from "../../math/scalarHelpers";
import { Vec3 } from "../../math/Vec3";
import { ClosestPointResult } from "./closestPoints";

const ac = /*@__PURE__*/ Vec3.create();
const ab = /*@__PURE__*/ Vec3.create();
const bc = /*@__PURE__*/ Vec3.create();
const a = /*@__PURE__*/ Vec3.create();
const c = /*@__PURE__*/ Vec3.create();
const n = /*@__PURE__*/ Vec3.create();
const ap = /*@__PURE__*/ Vec3.create();
const bp = /*@__PURE__*/ Vec3.create();
const cp = /*@__PURE__*/ Vec3.create();
const closestPoint = /*@__PURE__*/ Vec3.create();
const q = /*@__PURE__*/ Vec3.create();
const tempVector = /*@__PURE__*/ Vec3.create();

export function computeClosestPointOnTriangle(
  outClosestPoint: ClosestPointResult,
  inA: Vec3,
  inB: Vec3,
  inC: Vec3,
  mustIncludeC: boolean = false,
  squaredTolerance: number = 1e-10
): void {
  // Taken from: Real-Time Collision Detection - Christer Ericson (Section: Closest Point on Triangle to Point)
  // With p = 0

  // The most accurate normal is calculated by using the two shortest edges
  // See: https://box2d.org/posts/2014/01/troublesome-triangle/
  // The difference in normals is most pronounced when one edge is much smaller than the others (in which case the other 2 must have roughly the same length).
  // Therefore we can suffice by just picking the shortest from 2 edges and use that with the 3rd edge to calculate the normal.
  // We first check which of the edges is shorter and if bc is shorter than ac then we swap a with c to a is always on the shortest edge

  ac.subtractVectors(inC, inA);
  bc.subtractVectors(inC, inB);
  const swapAC = bc.dot(bc) < ac.dot(ac);

  a.copy(swapAC ? inC : inA);
  c.copy(swapAC ? inA : inC);

  // Calculate normal
  ab.subtractVectors(inB, a);
  ac.subtractVectors(c, a);
  n.crossVectors(ab, ac);
  const normalLengthSquared = n.squaredLength();

  // Check degenerate
  if (normalLengthSquared < 1.0e-11) {
    // Square(FLT_EPSILON) was too small and caused numerical problems, see test case TestCollideParallelTriangleVsCapsule

    // Degenerate, fallback to vertices and edges

    // Start with vertex C being the closest
    let closestSet = 0b0100;
    closestPoint.copy(inC);
    let bestDistanceSquared = inC.squaredLength();

    // If the closest point must include C then A or B cannot be closest
    // Note that we test vertices first because we want to prefer a closest vertex over a closest edge (this results in an outSet with fewer bits set)
    if (!mustIncludeC) {
      // Try vertex A
      const aLengthSquared = inA.squaredLength();
      if (aLengthSquared < bestDistanceSquared) {
        closestSet = 0b0001;
        closestPoint.copy(inA);
        bestDistanceSquared = aLengthSquared;
      }

      // Try vertex B
      const bLengthSquared = inB.squaredLength();
      if (bLengthSquared < bestDistanceSquared) {
        closestSet = 0b0010;
        closestPoint.copy(inB);
        bestDistanceSquared = bLengthSquared;
      }
    }

    // Edge AC
    const acLengthSquared = ac.squaredLength();
    if (acLengthSquared > squaredTolerance) {
      const v = clamp(-a.dot(ac) / acLengthSquared, 0.0, 1.0);
      q.addScaledToVector(a, ac, v);
      const distanceSquared = q.squaredLength();
      if (distanceSquared < bestDistanceSquared) {
        closestSet = 0b0101;
        closestPoint.copy(q);
        bestDistanceSquared = distanceSquared;
      }
    }

    // Edge BC
    bc.subtractVectors(inC, inB);
    const bcLengthSquared = bc.squaredLength();
    if (bcLengthSquared > squaredTolerance) {
      const v = clamp(-inB.dot(bc) / bcLengthSquared, 0.0, 1.0);
      q.addScaledToVector(inB, bc, v);
      const distanceSquared = q.squaredLength();
      if (distanceSquared < bestDistanceSquared) {
        closestSet = 0b0110;
        closestPoint.copy(q);
        bestDistanceSquared = distanceSquared;
      }
    }

    // If the closest point must include C then AB cannot be closest
    if (!mustIncludeC) {
      // Edge AB
      ab.subtractVectors(inB, inA);
      const abLengthSquared = ab.squaredLength();
      if (abLengthSquared > squaredTolerance) {
        const v = clamp(-inA.dot(ab) / abLengthSquared, 0.0, 1.0);
        q.addScaledToVector(inA, ab, v);
        const distanceSquared = q.squaredLength();
        if (distanceSquared < bestDistanceSquared) {
          closestSet = 0b0011;
          closestPoint.copy(q);
          bestDistanceSquared = distanceSquared;
        }
      }
    }

    outClosestPoint.pointSet = closestSet;
    outClosestPoint.point.copy(closestPoint);
    return;
  }

  // Check if P in vertex region outside A
  ap.negateVector(a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  if (d1 <= 0.0 && d2 <= 0.0) {
    outClosestPoint.pointSet = swapAC ? 0b0100 : 0b0001;
    outClosestPoint.point.copy(a); // barycentric coordinates (1,0,0)
    return;
  }

  // Check if P in vertex region outside B
  bp.negateVector(inB);
  const d3 = ab.dot(bp);
  const d4 = ac.dot(bp);
  if (d3 >= 0.0 && d4 <= d3) {
    outClosestPoint.pointSet = 0b0010;
    outClosestPoint.point.copy(inB); // barycentric coordinates (0,1,0)
    return;
  }

  // Check if P in edge region of AB, if so return projection of P onto AB
  if (d1 * d4 <= d3 * d2 && d1 >= 0.0 && d3 <= 0.0) {
    const v = d1 / (d1 - d3);
    outClosestPoint.pointSet = swapAC ? 0b0110 : 0b0011;
    outClosestPoint.point.addScaledToVector(a, ab, v); // barycentric coordinates (1-v,v,0)
    return;
  }

  // Check if P in vertex region outside C
  cp.negateVector(c);
  const d5 = ab.dot(cp);
  const d6 = ac.dot(cp);
  if (d6 >= 0.0 && d5 <= d6) {
    outClosestPoint.pointSet = swapAC ? 0b0001 : 0b0100;
    outClosestPoint.point.copy(c); // barycentric coordinates (0,0,1)
    return;
  }

  // Check if P in edge region of AC, if so return projection of P onto AC
  if (d5 * d2 <= d1 * d6 && d2 >= 0.0 && d6 <= 0.0) {
    const w = d2 / (d2 - d6);
    outClosestPoint.pointSet = 0b0101;
    outClosestPoint.point.addScaledToVector(a, ac, w); // barycentric coordinates (1-w,0,w)
    return;
  }

  // Check if P in edge region of BC, if so return projection of P onto BC
  const diff_d4_d3 = d4 - d3;
  const diff_d5_d6 = d5 - d6;
  if (d3 * d6 <= d5 * d4 && diff_d4_d3 >= 0.0 && diff_d5_d6 >= 0.0) {
    const w = diff_d4_d3 / (diff_d4_d3 + diff_d5_d6);
    outClosestPoint.pointSet = swapAC ? 0b0011 : 0b0110;
    tempVector.subtractVectors(c, inB);
    outClosestPoint.point.addScaledToVector(inB, tempVector, w); // barycentric coordinates (0,1-w,w)
    return;
  }

  // P inside face region.
  // Here we deviate from Christer Ericson's article to improve accuracy.
  // Determine distance between triangle and origin: distance = (centroid - origin) . normal / |normal|
  // Closest point to origin is then: distance . normal / |normal|
  // Note that this way of calculating the closest point is much more accurate than first calculating barycentric coordinates
  // and then calculating the closest point based on those coordinates.
  outClosestPoint.pointSet = 0b0111;
  tempVector.addVectors(a, inB);
  tempVector.addVectors(tempVector, c);
  outClosestPoint.point.scaleVector(n, tempVector.dot(n) / (3 * normalLengthSquared));
}
