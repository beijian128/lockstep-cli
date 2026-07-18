import { createClass, PoolClass, props } from "monomorph";
import { Mat3, mat3Keys } from "./Mat3";
import { Mat4 } from "./Mat4";
import { Vec3 } from "./Vec3";

export const quatKeys = ["x", "y", "z", "w"] as const;

const quatProps = props({
  x: 0.0,
  y: 0.0,
  z: 0.0,
  w: 1.0,
});

export type QuatInput = { x?: number; y?: number; z?: number, w?: number } | number[] | undefined;

export class Quat extends createClass<Quat>()<typeof quatProps, QuatInput>(quatProps) {
  constructor(
    data?: QuatInput,
    index?: number,
    pool?: PoolClass<Quat>,
  ) {
    if (Array.isArray(data)) {
      if (data.length && data.length < 4) {
        tempQuat.setFromEulerRadians(data[0], data[1] ?? 0, data[2] ?? 0);
      } else {
        tempQuat.x = data[0] ?? 0;
        tempQuat.y = data[1] ?? 0;
        tempQuat.z = data[2] ?? 0;
        tempQuat.w = data[3] ?? 1;
      }

      super(tempQuat, index, pool);
      return;
    }

    super(data, index, pool);
  }

  reset(data?: QuatInput) {
    if (Array.isArray(data)) {
      if (data.length && data.length < 4) {
        return this.setFromEulerRadians(data[0], data[1] ?? 0, data[2] ?? 0);
      }
      this.x = data[0] ?? 0;
      this.y = data[1] ?? 0;
      this.z = data[2] ?? 0;
      this.w = data[3] ?? 1;
    } else {
      if (data && data.w === undefined && (data.x || data.y || data.z)) {
        return this.setFromEulerRadians(data.x ?? 0, data.y ?? 0, data.z ?? 0);
      }
      this.x = data?.x ?? 0;
      this.y = data?.y ?? 0;
      this.z = data?.z ?? 0;
      this.w = data?.w ?? 1;
    }

    return this;
  }

  set(data?: QuatInput) {
    if (Array.isArray(data)) {
      if (data.length && data.length < 4) {
        return this.setFromEulerRadians(data[0], data[1] ?? 0, data[2] ?? 0);
      }
      this.x = data[0] ?? 0;
      this.y = data[1] ?? 0;
      this.z = data[2] ?? 0;
      this.w = data[3] ?? 1;
    } else if (data) {
      if (data.x !== undefined) {
        this.x = data.x;
      }

      if (data.y !== undefined) {
        this.y = data.y;
      }

      if (data.z !== undefined) {
        this.z = data.z;
      }

      if (data.w !== undefined) {
        this.w = data.w;
      }
    }

    return this;
  }

  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
  }

  normalize() {
    const length = this.length();
    if (length > 0) {
      this.x /= length;
      this.y /= length;
      this.z /= length;
      this.w /= length;
    }

    return this;
  }

  identity() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.w = 1;

    return this;
  }

  conjugateQuat(a: Quat): Quat {
    this.x = -a.x;
    this.y = -a.y;
    this.z = -a.z;
    this.w = a.w;
    return this;
  }

  multiplyQuats(a: Quat, b: Quat): Quat {
    const ax = a.x;
    const ay = a.y;
    const az = a.z;
    const aw = a.w;
    const bx = b.x;
    const by = b.y;
    const bz = b.z;
    const bw = b.w;

    this.x = ax * bw + aw * bx + ay * bz - az * by;
    this.y = ay * bw + aw * by + az * bx - ax * bz;
    this.z = az * bw + aw * bz + ax * by - ay * bx;
    this.w = aw * bw - ax * bx - ay * by - az * bz;
    return this;
  }

  normalizeQuat(a: Quat): Quat {
    const x = a.x;
    const y = a.y;
    const z = a.z;
    const w = a.w;
    let len = x * x + y * y + z * z + w * w;
    if (len > 0) {
      len = 1 / Math.sqrt(len);
    }
    this.x = x * len;
    this.y = y * len;
    this.z = z * len;
    this.w = w * len;
    return this;
  }

  setAxisAngle(axis: Vec3, angle: number): Quat {
    angle = angle * 0.5;
    let s = Math.sin(angle);
    this.x = s * axis.x;
    this.y = s * axis.y;
    this.z = s * axis.z;
    this.w = Math.cos(angle);
    return this;
  }

  dot(b: Quat) {
    return this.x * b.x + this.y * b.y + this.z * b.z + this.w * b.w;
  }

  notEquals(other: Quat, tolerance: number = 1e-6) {
    return (
      Math.abs(this.x - other.x) >= tolerance ||
      Math.abs(this.y - other.y) >= tolerance ||
      Math.abs(this.z - other.z) >= tolerance ||
      Math.abs(this.w - other.w) >= tolerance
    );
  }

  equals(other: Quat, tolerance: number = 1e-6) {
    return (
      Math.abs(this.x - other.x) < tolerance &&
      Math.abs(this.y - other.y) < tolerance &&
      Math.abs(this.z - other.z) < tolerance &&
      Math.abs(this.w - other.w) < tolerance
    );
  }

  intoEuler(out: Vec3) {
    // if rotation angle is small, can use an approximation
    // TODO: handle large angles
    if (this.w < 0) {
      out.x = -this.x * 2;
      out.y = -this.y * 2;
      out.z = -this.z * 2;
    } else {
      out.x = this.x * 2;
      out.y = this.y * 2;
      out.z = this.z * 2;
    }

    return this;
  }

  fromMat3(m: Mat3) {
    // TODO: this will not work with structs due to array indexing

    // Algorithm in Ken Shoemake's article in 1987 SIGGRAPH course notes
    // article "Quaternion Calculus and Fast Animation".
    let fTrace = m.e0 + m.e4 + m.e8;
    let fRoot;

    if (fTrace > 0.0) {
      // |w| > 1/2, may as well choose w > 1/2
      fRoot = Math.sqrt(fTrace + 1.0); // 2w
      this.w = 0.5 * fRoot;
      fRoot = 0.5 / fRoot; // 1/(4w)
      this.x = (m.e5 - m.e7) * fRoot;
      this.y = (m.e6 - m.e2) * fRoot;
      this.z = (m.e1 - m.e3) * fRoot;
    } else {
      // |w| <= 1/2
      let i = 0;
      if (m.e4 > m.e0) i = 1;
      if (m.e8 > m[mat3Keys[i * 3 + i]]) i = 2;
      let j = (i + 1) % 3;
      let k = (i + 2) % 3;

      fRoot = Math.sqrt(m[mat3Keys[i * 3 + i]] - m[mat3Keys[j * 3 + j]] - m[mat3Keys[k * 3 + k]] + 1.0);
      this[quatKeys[i]] = 0.5 * fRoot;
      fRoot = 0.5 / fRoot;
      this.w = (m[mat3Keys[j * 3 + k]] - m[mat3Keys[k * 3 + j]]) * fRoot;
      this[quatKeys[j]] = (m[mat3Keys[j * 3 + i]] + m[mat3Keys[i * 3 + j]]) * fRoot;
      this[quatKeys[k]] = (m[mat3Keys[k * 3 + i]] + m[mat3Keys[i * 3 + k]]) * fRoot;
    }

    return this;
  }

  fromMat4(m: Mat4) {
    tempMat3.fromMat4(m);
    this.fromMat3(tempMat3);
    return this;
  }

  computeRotationAngle(axis: Vec3) {
    if (this.w === 0.0) {
      return Math.PI;
    } else {
      vector.x = this.x;
      vector.y = this.y;
      vector.z = this.z;
      return 2 * Math.atan(vector.dot(axis) / this.w);
    }
  }

  setFromEulerRadians(x: number, y: number, z: number): this {
    const halfX = x * .5;
    const halfY = y * .5;
    const halfZ = z * .5;

    const c1 = Math.cos(halfX);
    const c2 = Math.cos(halfY);
    const c3 = Math.cos(halfZ);

    const s1 = Math.sin(halfX);
    const s2 = Math.sin(halfY);
    const s3 = Math.sin(halfZ);

    // XYZ order for the euler
    this.x = s1 * c2 * c3 + c1 * s2 * s3;
    this.y = c1 * s2 * c3 - s1 * c2 * s3;
    this.z = c1 * c2 * s3 + s1 * s2 * c3;
    this.w = c1 * c2 * c3 - s1 * s2 * s3;

    return this;
  }


  toObject() {
    return {
      x: this.x,
      y: this.y,
      z: this.z,
      w: this.w,
    };
  }
}

const vector = /*@__PURE__*/ Vec3.create();
const tempMat3 = /*@__PURE__*/ Mat3.create();
const tempQuat = /*@__PURE__*/ Quat.create();
