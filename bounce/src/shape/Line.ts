import { createClass, ChildType, props } from "monomorph";
import { Vec3 } from "../math/Vec3";

const lineProps = props({
  a: Vec3,
  b: Vec3,
});

export class Line extends createClass<Line>()(lineProps) {
  setFromPointAndDirection(point: Vec3, direction: Vec3, length: number): void {
    this.a.copy(point);
    this.b.addScaledToVector(point, direction, length);
  }
}
