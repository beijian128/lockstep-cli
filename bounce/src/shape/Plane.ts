import { createClass, ChildType, NumberType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Ray } from "./Ray";

const cross_bn_cn = /*@__PURE__*/ Vec3.create();

const planeProps = props({
  normal: Vec3,
  constant: 0,
});

export class Plane extends createClass<Plane>()(planeProps) {
  toObject() {
    return {
      normal: this.normal.toObject(),
      constant: this.constant,
    };
  }

  fromPointAndNormal(point: Vec3, normal: Vec3): void {
    this.normal.copy(normal);
    this.constant = -normal.dot(point);
  }

  signedDistance(point: Vec3): number {
    return point.dot(this.normal) + this.constant;
  }

  offsetAlongNormal(out: Plane, inDistance: number): void {
    out.copy(this);
    out.constant -= inDistance;
  }

  offsetPlaneAlongNormal(plane: Plane, inDistance: number) {
    this.normal.copy(plane.normal);
    this.constant = plane.constant - inDistance;
  }

  toString(): string {
    return `Plane { normal: ${this.normal.toString()}, constant: ${this.constant} }`;
  }

  static intersectPlanes(planeA: Plane, planeB: Plane, planeC: Plane, outPoint: Vec3): boolean {
    // We solve the equation:
    // |ax, ay, az, aw|   | x |   | 0 |
    // |bx, by, bz, bw| * | y | = | 0 |
    // |cx, cy, cz, cw|   | z |   | 0 |
    // | 0,	 0,	 0,	 1|   | 1 |   | 1 |
    // Where normal of plane 1 = (ax, ay, az), plane constant of 1 = aw, normal of plane 2 = (bx, by, bz) etc.
    // This involves inverting the matrix and multiplying it with [0, 0, 0, 1]

    // Fetch the normals and plane constants for the three planes

    cross_bn_cn.crossVectors(planeB.normal, planeC.normal);

    const denominator = planeA.normal.dot(cross_bn_cn);
    if (denominator === 0.0) {
      return false;
    }

    // The numerator is:
    // [aw*(bz*cy-by*cz)+ay*(bw*cz-bz*cw)+az*(by*cw-bw*cy)]
    // [aw*(bx*cz-bz*cx)+ax*(bz*cw-bw*cz)+az*(bw*cx-bx*cw)]
    // [aw*(by*cx-bx*cy)+ax*(bw*cy-by*cw)+ay*(bx*cw-bw*cx)]

    const a = planeA.normal;
    const b = planeB.normal;
    const c = planeC.normal;

    const ax = a.x;
    const ay = a.y;
    const az = a.z;

    const bx = b.x;
    const by = b.y;
    const bz = b.z;

    const cx = c.x;
    const cy = c.y;
    const cz = c.z;

    const aw = planeA.constant;
    const bw = planeB.constant;
    const cw = planeC.constant;

    outPoint.x = aw * (bz * cy - by * cz) + ay * (bw * cz - bz * cw) + az * (by * cw - bw * cy);
    outPoint.y = aw * (bx * cz - bz * cx) + ax * (bz * cw - bw * cz) + az * (bw * cx - bx * cw);
    outPoint.z = aw * (by * cx - bx * cy) + ax * (bw * cy - by * cw) + ay * (bx * cw - bw * cx);

    outPoint.scale(1 / denominator);
    return true;
  }

  /**
   * return the normalized fraction of the ray that intersects the plane in the interval [0.0, 1.0]
   */
  castRay(ray: Ray): number {
    const denominator = this.normal.dot(ray.direction);

    // case: ray is nearly parallel to the plane
    if (Math.abs(denominator) < 1e-6) {
      return 1.0;
    }

    const t = (this.constant - this.normal.dot(ray.origin)) / denominator;
    const fraction = t / ray.length;

    // case: ray does not intersect the plane
    if (fraction < 0.0 || fraction > 1.0) {
      return 1.0;
    }

    // case: ray intersects the plane
    return fraction;
  }
}
