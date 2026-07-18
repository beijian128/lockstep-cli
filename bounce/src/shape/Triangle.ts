import { createClass, ChildType, NumberType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Mat4 } from "../math/Mat4";
import { Aabb } from "./Aabb";
import { SupportMode, SupportShapeWithConvexRadius } from "./Convex";
import { Face } from "../physics/manifold/Face";
import { Ray } from "./Ray";

const triangleProps = props({
  computedBounds: ChildType(Aabb, undefined, true),
  normal: ChildType(Vec3, undefined, true),
  a: Vec3,
  b: Vec3,
  c: Vec3,
  subShapeId: NumberType(0, true),
  activeEdges: NumberType(0, true),
  // aabb: { struct: Aabb, readOnly: true },
  // activeEdges: { struct: Uint32, optional: true },
  // translation: { struct: Vec3, optional: true },
});

const ab = /*@__PURE__*/ Vec3.create();
const ac = /*@__PURE__*/ Vec3.create();

export class Triangle extends createClass<Triangle>()(triangleProps) {
  // type: ShapeType.triangle = ShapeType.triangle;

  computeNormal(out: Vec3): void {
    ab.subtractVectors(this.b, this.a);
    ac.subtractVectors(this.c, this.a);
    out.crossVectors(ab, ac);
    out.normalize();
  }

  computeCentroid(out: Vec3): void {
    out
      .addVectors(this.a, this.b)
      .addVector(this.c)
      .scale(1 / 3);
  }

  computeUnnormalizedNormal(out: Vec3): void {
    ab.subtractVectors(this.b, this.a);
    ac.subtractVectors(this.c, this.a);
    out.crossVectors(ab, ac);
  }

  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void {
    // TODO: take into account surface position for backfaces?
    this.computeNormal(out);
  }

  transform(isometry: Mat4) {
    this.a.transformByMat4(isometry);
    this.b.transformByMat4(isometry);
    this.c.transformByMat4(isometry);
  }

  computeLocalBounds(out: Aabb) {
    out.min.x = Math.min(this.a.x, this.b.x, this.c.x);
    out.min.y = Math.min(this.a.y, this.b.y, this.c.y);
    out.min.z = Math.min(this.a.z, this.b.z, this.c.z);

    out.max.x = Math.max(this.a.x, this.b.x, this.c.x);
    out.max.y = Math.max(this.a.y, this.b.y, this.c.y);
    out.max.z = Math.max(this.a.z, this.b.z, this.c.z);

    out.computeCentroid(out.centroid);
  }

  computeSupport(out: Vec3, direction: Vec3): void {
    const dotA = this.a.dot(direction);
    const dotB = this.b.dot(direction);
    const dotC = this.c.dot(direction);

    if (dotA > dotB) {
      if (dotA > dotC) {
        out.copy(this.a);
      } else {
        out.copy(this.c);
      }
    } else {
      if (dotB > dotC) {
        out.copy(this.b);
      } else {
        out.copy(this.c);
      }
    }
  }

  getConvexRadius(): number {
    return 0;
  }

  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius {
    // TODO: account for mode and scale not being supported like the other shapes
    // 1. either adjust the method signature to make mode and scale optional
    // 2. or add support for mode and scale
    return this;
  }

  toObject() {
    return {
      a: this.a.toObject(),
      b: this.b.toObject(),
      c: this.c.toObject(),
      normal: this.normal.toObject(),
    };
  }

  computeSupportingFace(out: Face, subShapeID: number, direction: Vec3, scale: number, centerOfMassTransform: Mat4) {
    // TODO: prescale transform

    // TODO: flip triangle if scaled inside out

    out.clear();
    out.pushVertex(this.a);
    out.pushVertex(this.b);
    out.pushVertex(this.c);
    out.transform(centerOfMassTransform);
  }
}
