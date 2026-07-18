import { createClass, ChildType, props } from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { SupportShape } from "../../shape/Convex";

const directionA = /*@__PURE__*/ Vec3.create();
const directionB = /*@__PURE__*/ Vec3.create();
const supportPointA = /*@__PURE__*/ Vec3.create();
const supportPointB = /*@__PURE__*/ Vec3.create();

const minkowskiDifferenceProps = props({
  direction: Vec3,
  point: Vec3,
  pointA: Vec3,
  pointB: Vec3,
});

export class MinkowskiDifference extends createClass<MinkowskiDifference>()(minkowskiDifferenceProps) {
  get isOriginBeyondSupportPoint(): boolean {
    return this.point.dot(this.direction) < 0;
  }

  getSupportPointOnMinkowskiDifference(shapeA: SupportShape, shapeB: SupportShape, direction: Vec3): void {
    directionA.copy(direction);
    directionB.negateVector(direction);

    shapeA.computeSupport(supportPointA, directionA);
    shapeB.computeSupport(supportPointB, directionB);

    this.direction.copy(direction);
    this.point.subtractVectors(supportPointA, supportPointB);
    this.pointA.copy(supportPointA);
    this.pointB.copy(supportPointB);
  }
}
