import { Vec3 } from "../../math/Vec3";
import { Vec4 } from "../../math/Vec4";

const ab = /*@__PURE__*/ Vec3.create();
const ac = /*@__PURE__*/ Vec3.create();
const ad = /*@__PURE__*/ Vec3.create();
const bd = /*@__PURE__*/ Vec3.create();
const bc = /*@__PURE__*/ Vec3.create();
const ab_cross_ac = /*@__PURE__*/ Vec3.create();
const ac_cross_ad = /*@__PURE__*/ Vec3.create();
const ad_cross_ab = /*@__PURE__*/ Vec3.create();
const bd_cross_bc = /*@__PURE__*/ Vec3.create();
const signP = /*@__PURE__*/ Vec4.create();
const signD = /*@__PURE__*/ Vec4.create();

export function isOriginOutsideOfTrianglePlanes(
  outResult: Vec4,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  tolerance: number = 1e-5
): void {
  ab.subtractVectors(b, a);
  ac.subtractVectors(c, a);
  ad.subtractVectors(d, a);
  bd.subtractVectors(d, b);
  bc.subtractVectors(c, b);

  ab_cross_ac.crossVectors(ab, ac);
  ac_cross_ad.crossVectors(ac, ad);
  ad_cross_ab.crossVectors(ad, ab);
  bd_cross_bc.crossVectors(bd, bc);

  // For each plane get the side on which the origin is
  signP.x = a.dot(ab_cross_ac); // ABC
  signP.y = a.dot(ac_cross_ad); // ACD
  signP.z = a.dot(ad_cross_ab); // ADB
  signP.w = b.dot(bd_cross_bc); // BDC

  // For each plane get the side that is outside (determined by the 4th point)
  signD.x = ad.dot(ab_cross_ac); // D
  signD.y = ab.dot(ac_cross_ad); // B
  signD.z = ac.dot(ad_cross_ab); // C
  signD.w = -ab.dot(bd_cross_bc); // A

  // handle all signD components are positive
  const allPositive = signD.x > 0 && signD.y > 0 && signD.z > 0 && signD.w > 0;
  if (allPositive) {
    outResult.x = signP.x >= -tolerance ? 1 : 0;
    outResult.y = signP.y >= -tolerance ? 1 : 0;
    outResult.z = signP.z >= -tolerance ? 1 : 0;
    outResult.w = signP.w >= -tolerance ? 1 : 0;
    return;
  }

  // handle all signD components are negative
  const allNegative = signD.x < 0 && signD.y < 0 && signD.z < 0 && signD.w < 0;
  if (allNegative) {
    outResult.x = signP.x <= tolerance ? 1 : 0;
    outResult.y = signP.y <= tolerance ? 1 : 0;
    outResult.z = signP.z <= tolerance ? 1 : 0;
    outResult.w = signP.w <= tolerance ? 1 : 0;
    return;
  }

  // handle mixed signs, degenerate tetrahedron
  outResult.x = 1;
  outResult.y = 1;
  outResult.z = 1;
  outResult.w = 1;
}
