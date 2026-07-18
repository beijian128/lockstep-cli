import { Vec3 } from "../../math/Vec3";

const n = /*@__PURE__*/ Vec3.create();
const ab = /*@__PURE__*/ Vec3.create();
const ac = /*@__PURE__*/ Vec3.create();
const ad = /*@__PURE__*/ Vec3.create();

export function isOriginOutsideOfPlane(a: Vec3, b: Vec3, c: Vec3, d: Vec3, tolerance: number = 1e-5): boolean {
  // Taken from: Real-Time Collision Detection - Christer Ericson (Section: Closest Point on Tetrahedron to Point)
  // With p = 0

  // Test if point p and d lie on opposite sides of plane through abc
  ab.subtractVectors(b, a);
  ac.subtractVectors(c, a);
  ad.subtractVectors(d, a);

  n.crossVectors(ab, ac);
  const signP = a.dot(n); // [AP AB AC]
  const signD = ad.dot(n); // [AD AB AC]

  // Points on opposite sides if expression signs are the same
  // Note that we left out the minus sign in signp so we need to check > 0 instead of < 0 as in Christer's book
  // We compare against a small negative value to allow for a little bit of slop in the calculations
  return signP * signD > -tolerance;
}
