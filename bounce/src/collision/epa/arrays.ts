import { PoolClass } from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { binaryHeapPop, binaryHeapPush } from "./binaryHeap";
import { StaticArray } from "./StaticArray";
import { Edge, Triangle } from "./structs";

class PointsBase extends StaticArray<Vec3> {
  pool: PoolClass<Vec3>;
  constructor(capacity: number) {
    super(capacity);
    this.pool = new Vec3.Pool(capacity);
    for (let i = 0; i < capacity; i++) {
      const instance = this.pool.create();
      this.pushBack(instance);
    }
    this.clear();
  }
}

export class Points extends PointsBase {
  getSizeRef() {
    return this;
  }
}

export class Edges extends StaticArray<Edge> {
  pool: PoolClass<Edge>;
  constructor(capacity: number) {
    super(capacity);
    this.pool = new Edge.Pool(capacity);
    for (let i = 0; i < capacity; i++) {
      const instance = this.pool.create();
      this.pushBack(instance);
    }
    this.clear();
  }
}

export class NewTriangles extends StaticArray<Triangle> {
  constructor(capacity: number) {
    super(capacity);
  }
}

export class Triangles extends StaticArray<Triangle> {
  constructor(capacity: number) {
    super(capacity);
  }
}

/**
 * Specialized triangles list that keeps them sorted on closest distance to origin
 */
export class TriangleQueue extends Triangles {
  constructor(capacity: number) {
    super(capacity);
  }

  /**
   * Function to sort triangles on closest distance to origin
   */
  static triangleSorter(inT1: Triangle, inT2: Triangle) {
    return inT1!.closestLengthSq > inT2!.closestLengthSq;
  }

  /**
   * Add triangle to the list
   */
  pushBack(inT: Triangle) {
    // Add to base
    super.pushBack(inT);

    // Mark in queue
    inT!.inQueue = true;

    // Resort heap
    binaryHeapPush(this.values, this.begin(), this.end(), TriangleQueue.triangleSorter);
  }

  /**
   * Peek the next closest triangle without removing it
   */
  peekClosest() {
    return this.front();
  }

  /**
   * Get next closest triangle
   */
  popClosest() {
    // Move closest to end
    binaryHeapPop(this.values, this.begin(), this.end(), TriangleQueue.triangleSorter);

    // Remove last triangle
    const t = this.back();
    this.popBack();
    return t;
  }
}
