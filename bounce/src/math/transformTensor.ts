import { Mat3 } from "./Mat3";
import { Quat } from "./Quat";

const normalizedOrientation = /*@__PURE__*/ Quat.create();
const localToWorldRotation = /*@__PURE__*/ Mat3.create();
const worldToLocalRotation = /*@__PURE__*/ Mat3.create();

export function transformTensor(out: Mat3, tensor: Mat3, orientation: Quat) {
  // create rotation transformation matrices
  normalizedOrientation.normalizeQuat(orientation);
  localToWorldRotation.fromQuat(normalizedOrientation);
  worldToLocalRotation.invertMat3(localToWorldRotation);

  // transform tensor
  out.multiplyMat3s(localToWorldRotation, tensor);
  out.multiplyMat3s(out, worldToLocalRotation);
}
