import { Mat4, Quat, Vec3 } from '@perplexdotgg/bounce';
import { ChildType, createClass, InputType, props } from 'monomorph';
import { Object3D } from 'three/webgpu';

const tempVec3 = Vec3.create();

const transformProps = props({
  position: Vec3,
  orientation: Quat,
  scale: ChildType(Vec3, { x: 1, y: 1, z: 1 }),
  matrix: Mat4,
  hasChangedThisFrame: true,
});

const smarty = new Object3D();

export default class Transform extends createClass<Transform>()(transformProps) {
  lookAt(target: Exclude<InputType<Vec3>, undefined>, outDirection: Vec3 = tempVec3) {
    smarty.position.set(this.position.x, this.position.y, this.position.z);
    tempVec3.set(target);
    smarty.lookAt(tempVec3.x, tempVec3.y, tempVec3.z);
    smarty.updateMatrixWorld();

    this.orientation.reset(smarty.quaternion);

    this.hasChangedThisFrame = true;

    outDirection.set(target)
      .subtractVector(this.position)
      .normalize();
  }

  /**
   * Updates the world matrix based on the current position, orientation, and scale
   * */
  composeMatrix(force = false) {
    if (this.hasChangedThisFrame || force) {
      this.matrix.compose(this.position, this.orientation, this.scale);
      this.hasChangedThisFrame = false;
    }
  }

  /**
   * Updates the position, orientation, and scale based on the current world matrix
   * */
  decomposeMatrix() {
    this.matrix.decompose(this.position, this.orientation, this.scale);
    this.hasChangedThisFrame = false;
  }
}

