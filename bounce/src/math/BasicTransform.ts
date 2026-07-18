import { createClass, ChildType, NumberType, props } from "monomorph";
import { Quat } from "./Quat";
import { Vec3 } from "./Vec3";

const basicTransformProps = props({
  position: Vec3,
  rotation: Quat,
  scale: 1.0,
});

export class BasicTransform extends createClass<BasicTransform>()(basicTransformProps) {
  equals(other: BasicTransform, tolerance: number = 1e-6) {
    return (
      this.position.equals(other.position, tolerance) &&
      this.rotation.equals(other.rotation, tolerance) &&
      Math.abs(this.scale - other.scale) < tolerance
    );
  }
}
