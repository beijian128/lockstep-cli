import { createClass, ChildType, NumberType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Aabb } from "./Aabb";
import { Isometry } from "../math/Isometry";
import { Triangle } from "./Triangle";

const rayProps = props({
  origin: Vec3,
  direction: Vec3,
  length: 0.0,
});

export class Ray extends createClass<Ray>()(rayProps) {
  intersectsAabb(aabb: Aabb): boolean {
    return aabb.intersectsRay(this);
  }

  transform(isometry: Isometry) {
    this.origin.transformVectorFromMat4(this.origin, isometry.matrix);
    isometry.matrix.multiply3x3(this.direction, this.direction);
    return this;
  }

  transformRay(ray: Ray, isometry: Isometry) {
    this.origin.transformVectorFromMat4(ray.origin, isometry.matrix);
    isometry.matrix.multiply3x3(this.direction, ray.direction);
    return this;
  }

  /**
   * algorithm: https://en.wikipedia.org/wiki/M%C3%B6ller%E2%80%93Trumbore_intersection_algorithm
   */
  intersectsTriangle(outResult: { fraction: number; hit: boolean }, triangle: Triangle) {
    ray_vector.copy(this.direction);

    edge1.subtractVectors(triangle.b, triangle.a);
    edge2.subtractVectors(triangle.c, triangle.a);
    ray_cross_e2.crossVectors(ray_vector, edge2);
    const det = edge1.dot(ray_cross_e2);

    if (det > -epsilon && det < epsilon) {
      outResult.hit = false; // parallel
      return;
    }

    const inv_det = 1.0 / det;
    s.subtractVectors(this.origin, triangle.a);
    const u = inv_det * s.dot(ray_cross_e2);

    if (u < -epsilon || u > 1 + epsilon) {
      outResult.hit = false;
      return;
    }

    s_cross_e1.crossVectors(s, edge1);
    const v = inv_det * ray_vector.dot(s_cross_e1);

    if (v < -epsilon || u + v > 1 + epsilon) {
      outResult.hit = false;
      return;
    }

    const t = inv_det * edge2.dot(s_cross_e1);

    if (t > epsilon && t <= this.length + epsilon) {
      outResult.fraction = t / this.length;
      outResult.hit = true;
    } else {
      // line hit but outside the ray segment
      outResult.hit = false;
    }
  }
}

const epsilon = 1e-6;
const edge1 = /*@__PURE__*/ Vec3.create();
const edge2 = /*@__PURE__*/ Vec3.create();
const ray_cross_e2 = /*@__PURE__*/ Vec3.create();
const s = /*@__PURE__*/ Vec3.create();
const s_cross_e1 = /*@__PURE__*/ Vec3.create();
const ray_vector = /*@__PURE__*/ Vec3.create();
