import { Body } from "../physics/Body";
import { Aabb } from "../shape/Aabb";
import { HeightMapVisitor } from "../shape/HeightMap";
import { Triangle } from "../shape/Triangle";
import { TriangleCollider } from "./TriangleCollider";

export class HeightMapCollider implements HeightMapVisitor {
  bodyA: Body | null;
  bodyB: Body | null;
  triangleCollider: TriangleCollider;
  shapeABoundsInBSpace: Aabb;

  constructor() {
    this.shapeABoundsInBSpace = Aabb.create() as Aabb;
    this.triangleCollider = new TriangleCollider();
    this.bodyA = null;
    this.bodyB = null;
  }

  initialize(shapeABoundsInBSpace: Aabb, bodyA: Body | null, bodyB: Body | null): void {
    this.shapeABoundsInBSpace.copy(shapeABoundsInBSpace);
    this.bodyA = bodyA;
    this.bodyB = bodyB;
  }

  shouldVisitBlock(block: Aabb): boolean {
    return this.shapeABoundsInBSpace.intersectsAabb(block);
  }

  visitTriangle(triangle: Triangle, activeEdges: number, triangleId: number): void {
    this.triangleCollider.collide(triangle, activeEdges, triangleId, this.bodyA, this.bodyB);
  }
}
