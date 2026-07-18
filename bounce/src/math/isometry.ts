import { createClass, ChildType, props } from "monomorph";
import { Mat4 } from "./Mat4";
import { Quat } from "./Quat";
import { Vec3 } from "./Vec3";
import { Mat3 } from "./Mat3";

const isometryProps = props({
  matrix: Mat4,
});

const tempTranslation = /*@__PURE__*/ Vec3.create();
const tempRotation = /*@__PURE__*/ Quat.create();
const rotation = /*@__PURE__*/ Mat3.create();

const inverseMatrix = /*@__PURE__*/ Mat4.create();

export class Isometry extends createClass<Isometry>()(isometryProps) {
  fromRotationAndTranslation(rotation?: Quat, translation?: Vec3) {
    if (rotation) {
      tempRotation.copy(rotation);
    } else {
      tempRotation.identity();
    }

    if (translation) {
      tempTranslation.copy(translation);
    } else {
      tempTranslation.zero();
    }

    this.matrix.fromRotationTranslation(tempRotation, tempTranslation);
    return this;
  }

  fromInverseRotationAndTranslation(rotation: Quat, translation: Vec3) {
    this.matrix.fromRotationTranslation(rotation, translation);
    this.matrix.invert();
    return this;
  }

  rotateVector(vector: Vec3) {
    rotation.fromMat4(this.matrix);
    vector.transformVectorFromMat3(vector, rotation);
    return vector;
  }

  inverseRotateVector(out: Vec3, vector: Vec3) {
    rotation.fromMat4(this.matrix);
    rotation.invert();
    out.transformVectorFromMat3(vector, rotation);
    return out;
  }

  transformPoint(point: Vec3) {
    point.transformFromMat4(this.matrix);
    return point;
  }

  inverseTransformPoint(point: Vec3) {
    inverseMatrix.invertMatrix(this.matrix);
    point.transformFromMat4(inverseMatrix);
    return point;
  }
}
