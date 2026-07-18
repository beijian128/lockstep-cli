import { createClass, ChildType, InputType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Face } from "../physics/manifold/Face";
import { Isometry } from "../math/Isometry";
import { Segment } from "./Segment";
import { Ray } from "./Ray";
import { Quat } from "../math/Quat";

const epsilon = 1e-7;
const newMin = /*@__PURE__*/ Vec3.create();
const newMax = /*@__PURE__*/ Vec3.create();
const col = /*@__PURE__*/ Vec3.create();
const a = /*@__PURE__*/ Vec3.create();
const b = /*@__PURE__*/ Vec3.create();

const aabbProps = props({
  min: Vec3,
  max: Vec3,
  centroid: ChildType(Vec3, undefined, true),
});

export class Aabb extends createClass<Aabb>()(aabbProps) {
  computeSupport(out: Vec3, direction: Vec3) {
    out.x = direction.x < 0 ? this.min.x : this.max.x;
    out.y = direction.y < 0 ? this.min.y : this.max.y;
    out.z = direction.z < 0 ? this.min.z : this.max.z;
  }

  computeSupportingFace(out: Face, inDirection: Vec3): void {
    const absX = Math.abs(inDirection.x);
    const absY = Math.abs(inDirection.y);
    const absZ = Math.abs(inDirection.z);

    const axis = absX > absY ? (absX > absZ ? 0 : 2) : absY > absZ ? 1 : 2;
    const component = inDirection.getComponentAtIndex(axis);
    if (component < 0) {
      switch (axis) {
        case 0: {
          out.pushVertexValues(this.max.x, this.min.y, this.min.z);
          out.pushVertexValues(this.max.x, this.max.y, this.min.z);
          out.pushVertexValues(this.max.x, this.max.y, this.max.z);
          out.pushVertexValues(this.max.x, this.min.y, this.max.z);
          break;
        }

        case 1: {
          out.pushVertexValues(this.min.x, this.max.y, this.min.z);
          out.pushVertexValues(this.min.x, this.max.y, this.max.z);
          out.pushVertexValues(this.max.x, this.max.y, this.max.z);
          out.pushVertexValues(this.max.x, this.max.y, this.min.z);
          break;
        }

        case 2: {
          out.pushVertexValues(this.min.x, this.min.y, this.max.z);
          out.pushVertexValues(this.max.x, this.min.y, this.max.z);
          out.pushVertexValues(this.max.x, this.max.y, this.max.z);
          out.pushVertexValues(this.min.x, this.max.y, this.max.z);
          break;
        }
      }
    } else {
      switch (axis) {
        case 0: {
          out.pushVertexValues(this.min.x, this.min.y, this.min.z);
          out.pushVertexValues(this.min.x, this.min.y, this.max.z);
          out.pushVertexValues(this.min.x, this.max.y, this.max.z);
          out.pushVertexValues(this.min.x, this.max.y, this.min.z);
          break;
        }

        case 1: {
          out.pushVertexValues(this.min.x, this.min.y, this.min.z);
          out.pushVertexValues(this.max.x, this.min.y, this.min.z);
          out.pushVertexValues(this.max.x, this.min.y, this.max.z);
          out.pushVertexValues(this.min.x, this.min.y, this.max.z);
          break;
        }

        case 2: {
          out.pushVertexValues(this.min.x, this.min.y, this.min.z);
          out.pushVertexValues(this.min.x, this.max.y, this.min.z);
          out.pushVertexValues(this.max.x, this.max.y, this.min.z);
          out.pushVertexValues(this.max.x, this.min.y, this.min.z);
          break;
        }
      }
    }
  }

  translate(translation: Vec3): void {
    this.min.addVector(translation);
    this.max.addVector(translation);
    this.computeCentroid(this.centroid);
  }

  translateAabb(aabb: Aabb, translation: Vec3): Aabb {
    this.min.addVectors(aabb.min, translation);
    this.max.addVectors(aabb.max, translation);
    this.computeCentroid(this.centroid);
    return this;
  }

  transform(transform: Isometry) {
    // start with the translation of the matrix
    transform.matrix.getTranslation(newMin);
    transform.matrix.getTranslation(newMax);

    // mow find the extreme points by considering the product of the min and max with each column of inMatrix
    for (let c = 0; c < 3; ++c) {
      transform.matrix.getColumn3(col, c);

      const minComponent = this.min.getComponentAtIndex(c);
      const maxComponent = this.max.getComponentAtIndex(c);

      a.scaleVector(col, minComponent);
      b.scaleVector(col, maxComponent);

      newMin.x += Math.min(a.x, b.x);
      newMin.y += Math.min(a.y, b.y);
      newMin.z += Math.min(a.z, b.z);

      newMax.x += Math.max(a.x, b.x);
      newMax.y += Math.max(a.y, b.y);
      newMax.z += Math.max(a.z, b.z);
    }

    // set the new bounding box
    this.min.copy(newMin);
    this.max.copy(newMax);
    this.computeCentroid(this.centroid);

    return this;
  }

  transformAabb(aabb: Aabb, transform: Isometry) {
    // start with the translation of the matrix
    transform.matrix.getTranslation(newMin);
    transform.matrix.getTranslation(newMax);

    // now find the extreme points by considering the product of the min and max with each column of inMatrix
    for (let c = 0; c < 3; ++c) {
      transform.matrix.getColumn3(col, c);

      const minComponent = aabb.min.getComponentAtIndex(c);
      const maxComponent = aabb.max.getComponentAtIndex(c);

      a.scaleVector(col, minComponent);
      b.scaleVector(col, maxComponent);

      newMin.x += Math.min(a.x, b.x);
      newMin.y += Math.min(a.y, b.y);
      newMin.z += Math.min(a.z, b.z);

      newMax.x += Math.max(a.x, b.x);
      newMax.y += Math.max(a.y, b.y);
      newMax.z += Math.max(a.z, b.z);
    }

    // set the new bounding box
    this.min.copy(newMin);
    this.max.copy(newMax);
    this.computeCentroid(this.centroid);

    return this;
  }

  intersectsAabb(aabb: Aabb) {
    return (
      this.min.x <= aabb.max.x &&
      this.max.x >= aabb.min.x &&
      this.min.y <= aabb.max.y &&
      this.max.y >= aabb.min.y &&
      this.min.z <= aabb.max.z &&
      this.max.z >= aabb.min.z
    );
  }

  unionAabb(aabb: Aabb) {
    this.min.minVectors(this.min, aabb.min);
    this.max.maxVectors(this.max, aabb.max);
    this.computeCentroid(this.centroid);
    return this;
  }

  unionAabbs(boxA: Aabb, boxB: Aabb) {
    this.min.minVectors(boxA.min, boxB.min);
    this.max.maxVectors(boxA.max, boxB.max);
    this.computeCentroid(this.centroid);
    return this;
  }

  expand(value: number) {
    this.min.x -= value;
    this.min.y -= value;
    this.min.z -= value;
    this.max.x += value;
    this.max.y += value;
    this.max.z += value;
    this.computeCentroid(this.centroid);
  }

  expandAabb(aabb: Aabb, value: number) {
    this.min.x = aabb.min.x - value;
    this.min.y = aabb.min.y - value;
    this.min.z = aabb.min.z - value;
    this.max.x = aabb.max.x + value;
    this.max.y = aabb.max.y + value;
    this.max.z = aabb.max.z + value;
    this.computeCentroid(this.centroid);
    return this;
  }

  setExtents(min: InputType<Vec3>, max: InputType<Vec3>) {
    this.min.set(min);
    this.max.set(max);
    this.computeCentroid(this.centroid);
    return this;
  }

  computeSurfaceArea() {
    const dx = this.max.x - this.min.x;
    const dy = this.max.y - this.min.y;
    const dz = this.max.z - this.min.z;
    return 2 * (dx * dy + dy * dz + dz * dx);
  }

  computeExtents(out: Vec3) {
    out.x = this.max.x - this.min.x;
    out.y = this.max.y - this.min.y;
    out.z = this.max.z - this.min.z;
  }

  computeLargestAxis() {
    const dx = this.max.x - this.min.x;
    const dy = this.max.y - this.min.y;
    const dz = this.max.z - this.min.z;

    if (dx >= dy && dx >= dz) {
      return 0;
    }

    if (dy >= dx && dy >= dz) {
      return 1;
    }

    return 2;
  }

  computeLargestComponent() {
    const dx = this.max.x - this.min.x;
    const dy = this.max.y - this.min.y;
    const dz = this.max.z - this.min.z;

    if (dx >= dy) {
      if (dx >= dz) {
        return "x";
      } else {
        return "z";
      }
    } else {
      if (dy >= dz) {
        return "y";
      } else {
        return "z";
      }
    }
  }

  computeCentroid(out: Vec3) {
    out.x = (this.min.x + this.max.x) * 0.5;
    out.y = (this.min.y + this.max.y) * 0.5;
    out.z = (this.min.z + this.max.z) * 0.5;
    return out;
  }

  computeHalfExtents(out: Vec3) {
    out.subtractVectors(this.max, this.min);
    out.scaleVector(out, 0.5);
  }

  /**
   * expand this aabb to include the given point
   * @param point the vec3 to expand to. meaning if the point is outside the aabb, it will expand to include the point
   * @returns
   */
  expandToPoint(point: Vec3) {
    this.min.minVector(point);
    this.max.maxVector(point);
    return this;
  }

  enclosesAabb(aabb: Aabb) {
    return (
      this.min.x <= aabb.min.x &&
      this.max.x >= aabb.max.x &&
      this.min.y <= aabb.min.y &&
      this.max.y >= aabb.max.y &&
      this.min.z <= aabb.min.z &&
      this.max.z >= aabb.max.z
    );
  }

  expandByVector(vector: Vec3) {
    this.min.x -= vector.x;
    this.min.y -= vector.y;
    this.min.z -= vector.z;
    this.max.x += vector.x;
    this.max.y += vector.y;
    this.max.z += vector.z;
  }

  toString() {
    return `Aabb(min: ${[this.min.x, this.min.y, this.min.z].join(", ")}, max: ${[
      this.max.x,
      this.max.y,
      this.max.z,
    ].join(", ")})`;
  }

  intersectsRay(ray: Ray) {
    segment.setFromRay(ray);
    return this.intersectsSegment(segment);
  }

  /**
   * from Christer Ericson's book "Real-Time Collision Detection", "5.3.3 Intersecting Ray or Segment Against Box"
   */
  intersectsSegment(segment: Segment) {
    this.computeCentroid(aabbCenter);
    this.computeHalfExtents(aabbHalfExtents);

    segment.computeCenter(segmentCenter);
    segment.computeHalfExtents(segmentHalfExtents);

    // translate the segment to the aabb space
    segmentCenter.subtractVectors(segmentCenter, aabbCenter);

    // test the 6 separating axes

    // try the aabb axes first

    // for any given axis, if the projection of the segment center onto the axis is greater than the sum of the half extents of the aabb and the segment, then the aabb and the segment do not intersect
    let adx = Math.abs(segmentHalfExtents.x);
    if (Math.abs(segmentCenter.x) > aabbHalfExtents.x + adx) {
      return false;
    }

    let ady = Math.abs(segmentHalfExtents.y);
    if (Math.abs(segmentCenter.y) > aabbHalfExtents.y + ady) {
      return false;
    }

    let adz = Math.abs(segmentHalfExtents.z);
    if (Math.abs(segmentCenter.z) > aabbHalfExtents.z + adz) {
      return false;
    }

    // try the segment cross aabb axes next

    // an epsilon is added to the half extents to counteract floating point errors when segment is near parallel to an axis
    adx += epsilon;
    ady += epsilon;
    adz += epsilon;

    if (
      Math.abs(segmentCenter.y * segmentHalfExtents.z - segmentCenter.z * segmentHalfExtents.y) >
      aabbHalfExtents.y * adz + aabbHalfExtents.z * ady
    ) {
      return false;
    }

    if (
      Math.abs(segmentCenter.z * segmentHalfExtents.x - segmentCenter.x * segmentHalfExtents.z) >
      aabbHalfExtents.x * adz + aabbHalfExtents.z * adx
    ) {
      return false;
    }

    if (
      Math.abs(segmentCenter.x * segmentHalfExtents.y - segmentCenter.y * segmentHalfExtents.x) >
      aabbHalfExtents.x * ady + aabbHalfExtents.y * adx
    ) {
      return false;
    }

    // if the segment passes all the tests, then it intersects the aabb

    return true;
  }

  toObject() {
    return {
      min: this.min.toObject(),
      max: this.max.toObject(),
    };
  }
}

const segment = /*@__PURE__*/ Segment.create();
const aabbCenter = /*@__PURE__*/ Vec3.create();
const aabbHalfExtents = /*@__PURE__*/ Vec3.create();
const segmentCenter = /*@__PURE__*/ Vec3.create();
const segmentHalfExtents = /*@__PURE__*/ Vec3.create();
