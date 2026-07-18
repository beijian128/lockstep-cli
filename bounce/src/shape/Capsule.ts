import {
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Face } from "../physics/manifold/Face";
import { Mat4 } from "../math/Mat4";
import { Quat } from "../math/Quat";
import { ConvexShapeInterface, ShapeType } from "./Shape";
import type { World } from "../world";
import { Isometry } from "../math/Isometry";
import { Mat3 } from "../math/Mat3";
import { CollisionResult } from "../collision/collide/collide";
import { Aabb } from "./Aabb";
import { SupportMode, SupportShapeWithConvexRadius } from "./Convex";
import { Triangle } from "../collision/epa/structs";

/// Used by (Tapered)CapsuleShape to determine when supporting face is an edge rather than a point (unit: meter)
export const capsuleProjectionSlop = 0.02;

const scaledHalfHeightOfCylinder = /*@__PURE__*/ Vec3.create();
const tempVector = /*@__PURE__*/ Vec3.create();
const yAxis = /*@__PURE__*/ Vec3.create();
const extent = /*@__PURE__*/ Vec3.create();
const radiusVector = /*@__PURE__*/ Vec3.create();
const halfHeightOfCylinder = /*@__PURE__*/ Vec3.create();
const isometry = /*@__PURE__*/ Isometry.create();
const horizontalDirection = /*@__PURE__*/ Vec3.create();
const support = /*@__PURE__*/ Vec3.create();
const supportTop = /*@__PURE__*/ Vec3.create();
const negatedScaledHalfHeightOfCylinder = /*@__PURE__*/ Vec3.create();
const supportBottom = /*@__PURE__*/ Vec3.create();

const capsuleNoConvexProps = props({
  halfHeightOfCylinder: Vec3,
  convexRadius: 0,
});

export class CapsuleNoConvex extends createClass<CapsuleNoConvex>()(capsuleNoConvexProps) {
  computeSupport(out: Vec3, direction: Vec3): void {
    if (direction.y > 0) {
      out.copy(this.halfHeightOfCylinder);
    } else {
      out.negateVector(this.halfHeightOfCylinder);
    }
  }

  getConvexRadius(): number {
    return this.convexRadius;
  }

  computeSupportingFace(out: Face, subShapeID: number, direction: Vec3, scale: number, centerOfMassTransform: Mat4) {
    throw new Error("Method not implemented.");
  }
}

const capsuleWithConvexProps = props({
  halfHeightOfCylinder: Vec3,
  radius: 0,
});

export class CapsuleWithConvex extends createClass<CapsuleWithConvex>()(capsuleWithConvexProps) {
  computeSupport(out: Vec3, direction: Vec3): void {
    const len = direction.length();

    if (len > 0) {
      // vec3.scaleAndAdd(out, direction, direction, this.radius / len);
      out.scaleVector(direction, this.radius / len);
    } else {
      out.zero();
    }

    if (direction.y > 0) {
      out.addVector(this.halfHeightOfCylinder);
    } else {
      out.subtractVector(this.halfHeightOfCylinder);
    }
  }

  getConvexRadius(): number {
    return 0;
  }

  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    centerOfMassTransform: Mat4
  ): void {
    throw new Error("Method not implemented.");
  }
}

const capsuleProps = props({
  computedCenterOfMass: ChildType(Vec3, undefined, true),
  computedVolume: NumberType(0.0, true),
  computedAabb: ChildType(Aabb, undefined, true),
  radius: 0,
  height: 0,
  copyForDiff: LazyReferenceType<Capsule>((() => Capsule) as () => never),
  capsuleNoConvex: ChildType(CapsuleNoConvex, undefined, true),
  capsuleWithConvex: ChildType(CapsuleWithConvex, undefined, true),
});

const afterConstructorCode = `
  this.world = null;
`;

export class Capsule
  extends createClass<Capsule>({ afterConstructorCode })(capsuleProps)
  implements ConvexShapeInterface
{
  type: ShapeType.capsule = ShapeType.capsule;

  declare world: World | null;

  intersectsAabb(aabb: Aabb): boolean {
    throw new Error("Method not implemented.");
  }

  computeSupport(out: Vec3, direction: Vec3): void {
    throw new Error("Method not implemented.");
  }

  getHalfHeightOfCylinder(): number {
    return this.height / 2;
  }

  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius {
    // get scaled capsule
    const absScale = Math.abs(scale);

    scaledHalfHeightOfCylinder.set({ x: 0, y: scale * this.getHalfHeightOfCylinder(), z: 0 });
    const scaledRadius = scale * this.radius;

    switch (mode) {
      case SupportMode.IncludeConvexRadius: {
        this.capsuleWithConvex.halfHeightOfCylinder.copy(scaledHalfHeightOfCylinder);
        this.capsuleWithConvex.radius = scaledRadius;
        return this.capsuleWithConvex;
      }

      case SupportMode.ExcludeConvexRadius: {
        this.capsuleNoConvex.halfHeightOfCylinder.copy(scaledHalfHeightOfCylinder);
        this.capsuleNoConvex.convexRadius = scaledRadius;
        return this.capsuleNoConvex;
      }

      default: {
        throw new Error(`Invalid support mode: ${mode}`);
      }
    }
  }

  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void {
    yAxis.set({ x: 0, y: 1, z: 0 });

    if (inLocalSurfacePosition.y > this.getHalfHeightOfCylinder()) {
      tempVector.set({ x: 0, y: this.getHalfHeightOfCylinder(), z: 0 });
      out.subtractVectors(inLocalSurfacePosition, tempVector);
      out.normalize();
      return;
    } else if (inLocalSurfacePosition.y < -this.getHalfHeightOfCylinder()) {
      tempVector.set({ x: 0, y: -this.getHalfHeightOfCylinder(), z: 0 });
      out.subtractVectors(inLocalSurfacePosition, tempVector);
      out.normalize();
      return;
    } else {
      out.set({ x: inLocalSurfacePosition.x, y: 0, z: inLocalSurfacePosition.z });
      out.normalizedOr(out, yAxis);
      return;
    }
  }

  computeInertiaTensor(out: Mat3, mass: number): void {
    // assumptions:
    // 1. capsule's center-of-mass is at origin
    // 2. capsule is not transformed
    // 3. capsule has uniform density = 1
    // 4. capsule is aligned with the y-axis
    // derivation: chapter 14 of Game Engine Gems Volume I: http://www.gameenginegems.net/geg1.php
    const { radius, height } = this;

    const heightSquared = height * height;
    const radiusSquared = radius * radius;

    // common terms
    const commonMultiplier = mass / (4 * radius + 3 * height);
    const commonMassTerm1 = 2 * radius * commonMultiplier;
    const commonMassTerm2 = 3 * height * commonMultiplier;
    const commonRadiusTerm = (4 / 5) * radiusSquared;

    // axis-aligned terms
    const xxTerm1 = (3 / 4) * radius * height + (1 / 2) * heightSquared;
    const xxTerm2 = (1 / 4) * radiusSquared + (1 / 12) * heightSquared;
    const yyTerm = (1 / 2) * radiusSquared;

    // axis-aligned inertias
    const xxInertia = commonMassTerm1 * (commonRadiusTerm + xxTerm1) + commonMassTerm2 * xxTerm2;
    const yyInertia = commonMassTerm1 * commonRadiusTerm + commonMassTerm2 * yyTerm;
    const zzInertia = xxInertia;

    // set inertia tensor
    out.fromArray([xxInertia, 0, 0, 0, yyInertia, 0, 0, 0, zzInertia]);
  }

  computeInverseInertiaTensor(out: Mat3, mass: number): void {
    this.computeInertiaTensor(out, mass);
    out.invert();
  }

  computeWorldBounds(out: Aabb, translation: Vec3, rotation: Quat) {
    // TODO: apply rotation if shape's center of mass is not at the origin?
    isometry.fromRotationAndTranslation(rotation, translation);
    out.transformAabb(this.computedAabb, isometry);
  }

  collideTriangle(result: CollisionResult, triangle: Triangle, isometry: Isometry) {
    throw new Error("Method not implemented.");
  }

  computeSupportingFace(out: Face, subShapeID: number, direction: Vec3, scale: number, centerOfMassTransform: Mat4) {
    out.clear();

    // Get direction in horizontal plane

    horizontalDirection.copy(direction);
    horizontalDirection.y = 0;

    // check zero vector, in this case we're hitting from top/bottom so there's no supporting face
    const horizontalDirectionLength = horizontalDirection.length();
    if (horizontalDirectionLength === 0) {
      return;
    }

    // get scaled capsule
    scale = Math.abs(scale);

    scaledHalfHeightOfCylinder.set({ x: 0, y: scale * this.getHalfHeightOfCylinder(), z: 0 });
    const scaledRadius = scale * this.radius;

    // Get support point for top and bottom sphere in the opposite of 'direction' (including convex radius)

    support.scaleVector(horizontalDirection, scaledRadius / horizontalDirectionLength);
    supportTop.subtractVectors(scaledHalfHeightOfCylinder, support);
    negatedScaledHalfHeightOfCylinder.negateVector(scaledHalfHeightOfCylinder);
    supportBottom.subtractVectors(negatedScaledHalfHeightOfCylinder, support);

    // get projection on inDirection
    // Note that inDirection is not normalized, so we need to divide by inDirection.Length() to get the actual projection
    // We've multiplied both sides of the if below with inDirection.Length()
    const projTop = supportTop.dot(direction);
    const projBottom = supportBottom.dot(direction);

    // If projection is roughly equal then return line, otherwise we return nothing as there's only 1 point
    if (Math.abs(projTop - projBottom) < capsuleProjectionSlop * direction.length()) {
      supportTop.transformVectorFromMat4(supportTop, centerOfMassTransform);
      out.pushVertex(supportTop);

      supportBottom.transformVectorFromMat4(supportBottom, centerOfMassTransform);
      out.pushVertex(supportBottom);
      // out.log("hitting side capsule face");
    } else {
      // out.log("hitting non-side capsule face");
    }

    // console.log("capsule supporting face with vertex count", out.vertexCount);
  }

  get isConvex(): boolean {
    return true;
  }

  hasChanged() {
    return (
      this.copyForDiff !== null && (this.radius !== this.copyForDiff.radius || this.height !== this.copyForDiff.height)
    );
  }

  commitChanges() {
    if (this.hasChanged()) {
      updateShape(this);
      // this.world?.updateBodyProperties();
    }
  }
}

const oldCreate = Capsule.create;
Capsule.create = function () {
  const shape = oldCreate.apply(this, arguments as any);
  updateShape(shape);
  return shape;
};

function updateCopyForDiff(shape: Capsule) {
  if (shape.copyForDiff) {
    shape.copyForDiff.copy(shape);
    shape.copyForDiff.copyForDiff = null;
  }
}

function updateCenterOfMass(shape: Capsule) {
  shape.computedCenterOfMass.zero();
}

function updateVolume(shape: Capsule) {
  shape.computedVolume =
    (4 / 3) * Math.PI * shape.radius * shape.radius * shape.radius +
    Math.PI * shape.radius * shape.radius * shape.height;
}

function updateLocalBounds(shape: Capsule) {
  radiusVector.replicate(shape.radius);
  halfHeightOfCylinder.set({ x: 0, y: shape.getHalfHeightOfCylinder(), z: 0 });
  extent.addVectors(radiusVector, halfHeightOfCylinder);
  shape.computedAabb.min.negateVector(extent);
  shape.computedAabb.max.copy(extent);
}

function updateShape(shape: Capsule) {
  updateCopyForDiff(shape);
  updateCenterOfMass(shape);
  updateVolume(shape);
  updateLocalBounds(shape);
}
