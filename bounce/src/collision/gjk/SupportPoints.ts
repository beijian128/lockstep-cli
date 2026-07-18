import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";
import { Points } from "../epa/arrays";

const negatedDirection = /*@__PURE__*/ Vec3.create();

const p = /*@__PURE__*/ Vec3.create();
const q = /*@__PURE__*/ Vec3.create();
const y = /*@__PURE__*/ Vec3.create();

export class SupportPoints {
  mY: Points;
  mP: Points;
  mQ: Points;

  constructor(capacity: number) {
    this.mY = new Points(capacity);
    this.mP = new Points(capacity);
    this.mQ = new Points(capacity);
  }

  clear() {
    this.mY.clear();
    this.mP.clear();
    this.mQ.clear();
  }

  // Calculate and add new support point to the list of points
  add(inA: SupportShape, inB: SupportShape, inDirection: Vec3) {
    negatedDirection.negateVector(inDirection);

    inA.computeSupport(p, inDirection);
    inB.computeSupport(q, negatedDirection);
    y.subtractVectors(p, q);

    // Store new point
    this.mY.pushBackCopy(y);
    this.mP.pushBackCopy(p);
    this.mQ.pushBackCopy(q);

    // return the index of the new point
    return this.mY.size() - 1;
  }

  popBack() {
    this.mY.popBack();
    this.mP.popBack();
    this.mQ.popBack();
  }
}
