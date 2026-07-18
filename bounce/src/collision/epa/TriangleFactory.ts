import { initTriangle, Triangle } from "./structs";
import { ArrayPool } from "../../helpers";
import { Vec3 } from "../../math/Vec3";

export class TriangleFactory {
  pool: ArrayPool<Triangle>;
  minTriangleArea: number;
  barycentricEpsilon: number;

  constructor(maxTriangles: number, minTriangleArea: number, barycentricEpsilon: number) {
    this.pool = new ArrayPool(Triangle, maxTriangles);
    this.minTriangleArea = minTriangleArea;
    this.barycentricEpsilon = barycentricEpsilon;
  }

  clear() {
    this.pool.clear();
  }

  createTriangle(inIdx0: number, inIdx1: number, inIdx2: number, inPositions: Vec3[]) {
    const triangle = this.pool.create();
    if (!triangle) {
      return null; // Pool is exhausted
    }
    initTriangle(triangle, inIdx0, inIdx1, inIdx2, inPositions, this.minTriangleArea, this.barycentricEpsilon);
    return triangle;
  }

  freeTriangle(inT: Triangle) {
    this.pool.remove(inT);
  }
}
