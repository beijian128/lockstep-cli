import { createClass, ChildType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Ray } from "./Ray";

const segmentProps = props({
  pointA: Vec3,
  pointB: Vec3,
});

export class Segment extends createClass<Segment>()(segmentProps) {
  computeCenter(out: Vec3) {
    out.addVectors(this.pointA, this.pointB);
    out.scaleVector(out, 0.5);
  }

  computeHalfExtents(out: Vec3) {
    out.subtractVectors(this.pointB, this.pointA);
    out.scaleVector(out, 0.5);
  }

  setFromRay(ray: Ray) {
    this.pointA.copy(ray.origin);
    this.pointB.addScaledToVector(ray.origin, ray.direction, ray.length);
  }
}
