import { Vec3 } from "../math/Vec3";
import { Body } from "../physics/Body";
import { Aabb } from "../shape/Aabb";
import { HeightMapVisitor } from "../shape/HeightMap";
import { Ray } from "../shape/Ray";
import { Triangle } from "../shape/Triangle";
import { TriangleCaster } from "./TriangleCaster";

export class HeightMapCaster implements HeightMapVisitor {
  halfExtents: Vec3;
  ray: Ray;
  triangleCaster: TriangleCaster;
  bodyA: Body | null = null;
  bodyB: Body | null = null;

  constructor(triangleCaster: TriangleCaster) {
    this.triangleCaster = triangleCaster;
    this.halfExtents = Vec3.create() as Vec3;
    this.ray = Ray.create() as Ray;
  }

  initialize(halfExtents: Vec3, ray: Ray, bodyA: Body | null, bodyB: Body | null): void {
    this.halfExtents.copy(halfExtents);
    this.ray.copy(ray);
    this.bodyA = bodyA;
    this.bodyB = bodyB;
  }

  shouldVisitBlock(block: Aabb): boolean {
    // expand the block aabb by the extents of the shape aabb
    block.expandByVector(this.halfExtents);
    return this.ray.intersectsAabb(block);
  }

  visitTriangle(triangle: Triangle, activeEdges: number, triangleId: number): void {
    this.triangleCaster.cast(triangle, activeEdges, triangleId, this.bodyA, this.bodyB);
  }
}
