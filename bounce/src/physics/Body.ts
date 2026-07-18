import {
  BooleanType,
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinition,
  PropertyDefinitionReference,
  ReferenceType,
  WithPool,
  ConvertedInputPropertyDefinitionMap,
  DerivePropertyDefinitionMapInput,
  props,
} from "monomorph";
import { CoefficientFunctionType } from "./solver/ContactConstraintModule";
import { Vec3 } from "../math/Vec3";
import { Quat } from "../math/Quat";
import { Sphere } from "../shape/Sphere";
import { Face } from "./manifold/Face";
import { Mat4 } from "../math/Mat4";
import { transformTensor } from "../math/transformTensor";
import { Mat3 } from "../math/Mat3";
import { Box } from "../shape/Box";
import { Shape, ShapeType } from "../shape/Shape";
import { Aabb } from "../shape/Aabb";
import type { World } from "../world";
import { BodyPairEdge } from "./broadphase/BodyPairsModule";
import { BvhNode } from "./broadphase/BvhTree";
import { CompoundShape } from "../shape/CompoundShape";
import ConvexHull from "../shape/ConvexHull";
import { Capsule } from "../shape/Capsule";
import { HeightMap } from "../shape/HeightMap";
import { Cylinder } from "../shape/Cylinder";
import { TriangleMesh } from "../shape/TriangleMesh";
import { Isometry } from "../math/Isometry";
import { AllFlag } from "./CollisionFilter";
import { ConstraintPairEdge } from "./broadphase/ConstraintPairsModule";

const centerOfMassTransform = /*@__PURE__*/ Mat4.create();
const shapeCenterOfMassInLocalSpace = /*@__PURE__*/ Vec3.create();
const negatedBaseOffset = /*@__PURE__*/ Vec3.create();
const localDirection = /*@__PURE__*/ Vec3.create();

const rotationVector = /*@__PURE__*/ Vec3.create();
const axis = /*@__PURE__*/ Vec3.create();
const rotationQuaternion = /*@__PURE__*/ Quat.create();

const quaternionDelta = /*@__PURE__*/ Quat.create();

const accelerationDueToForces = /*@__PURE__*/ Vec3.create();
const accelerationDueToGravity = /*@__PURE__*/ Vec3.create();
const linearAcceleration = /*@__PURE__*/ Vec3.create();
const angularAcceleration = /*@__PURE__*/ Vec3.create();

const worldToLocalTransform = /*@__PURE__*/ Isometry.create();
const inLocalSurfacePosition = /*@__PURE__*/ Vec3.create();

export const enum BodyType {
  dynamic,
  kinematic,
  static,
}

export const enum ColliderType {
  resolveContact,
  // hasIntersectionOnly,
  // findContactManifoldOnly,
  // attractor,
}

const bodyProps = props({
  /** BodyType.static, BodyType.kinematic or BodyType.dynamic */
  type: NumberType(BodyType.dynamic) as PropertyDefinition<BodyType, true>,
  /** Position of the body's center in world space
   * @default { x: 0, y: 0, z: 0 }
   */
  position: Vec3,
  /** Orientation of the body in world space. Accepts both quat and eul angle (treated as XYZ order) as input when using .create(), .set() and .reset().
   * @default { x: 0, y: 0, z: 0, w: 1 }
   */
  orientation: Quat,
  /** Linear velocity of the body
   * @default { x: 0, y: 0, z: 0 }
   */
  linearVelocity: Vec3,
  /** Angular velocity of the body
   * @default { x: 0, y: 0, z: 0 }
   */
  angularVelocity: Vec3,
  /** Coefficient of friction of the body, typically between 0 and 1.
   * @default the friction value set in the world options (which itself defaults to 0.5)
  */
  friction: 0.0,
  /** Whether to use the minimum, maximum or average (default) value for friction between the two bodies involved in a collision
   * @default CoefficientFunctionType.average
   */
  frictionFunction: NumberType(CoefficientFunctionType.average) as PropertyDefinition<CoefficientFunctionType, true>,
  /** Coefficient of restitution of the body, typically between 0 and 1. 0 means no bounciness or elasticity. 1 means full bouncy or elastic.
   * @default the restitution value set in the world options (which itself defaults to 0.5)
   */
  restitution: 0.0,
  /** Whether to use the minimum, maximum or average (default) value for restitution between the two bodies involved in a collision
   * @default CoefficientFunctionType.average
   */
  restitutionFunction: NumberType(CoefficientFunctionType.average) as PropertyDefinition<CoefficientFunctionType, true>,
  /** Whether the body is currently sleeping (this is automatically managed) */
  isSleeping: BooleanType(false, true),

  /** Scale factor for gravity applied to the body. Set to 0 to disable gravity on this body. */
  gravityScale: 1.0,

  /** Density of the body in kilograms per cubic meter. If unspecified, density will be derived from the body's mass and its shape's volume */
  density: 0.0,
  /** Mass of the body in kilograms. Mass is automatically derived from the body's density and its shape's volume, unless the density is set to 0, in which case, the density is derived from the mass. */
  mass: 0.0,

  /** Collision groups the body belongs to
   * @default AllFlag, which means the body belongs to all groups
   */
  belongsToGroups: NumberType(AllFlag),
  /** Collision groups the body can collide with
   * @default AllFlag, which means the body can collide with all groups
   */
  collidesWithGroups: NumberType(AllFlag),

  /** Whether the body is allowed to sleep
   * @default true
   */
  isSleepingEnabled: BooleanType(true),
  /** Linear damping applied to the body. Set to a negative value to use the world's default linear damping
   * @default -1, which means to use the world's default linear damping
   */
  linearDamping: -1.0,
  /** Angular damping applied to the body. Set to a negative value to use the world's default angular damping.
   * @default -1, which means to use the world's default angular damping
   */
  angularDamping: -1.0,


  /** Mainly for internal use. Time the body has been without moving, automatically maintained and used for sleep detection */
  timeWithoutMoving: NumberType(0.0, true),
  /** Mainly for internal use. Computed center of mass position in world space. This is automatically updated when the body's shape, position or orientation changes (after commitChanged is called) */
  computedCenterOfMassPosition: ChildType(Vec3, undefined, true),
  /** Mainly for internal use. Computed axis-aligned bounding box of the body in world space. This is automatically updated when the body's shape, position or orientation changes (after commitChanged is called) */
  computedBounds: ChildType(Aabb, undefined, true),
  /** Mainly for internal use. Computed expanded axis-aligned bounding box of the body in world space. This is automatically updated when the body's shape, position or orientation changes (after commitChanged is called) */
  computedExpandedBounds: ChildType(Aabb, undefined, true),
  /** Mainly for internal use. */
  // previousComputedCenterOfMassPosition: ChildType(Vec3, undefined, true),
  /** Mainly for internal use. */
  // previousOrientation: ChildType(Quat, undefined, true),
  /** Mainly for internal use. This is the type of the current shape, e.g. sphere, box, etc */
  shapeType: NumberType(ShapeType.box) as PropertyDefinition<ShapeType, true>,
  // we need to do "as 'shape' ..." otherwise they are just 'string' and not the actual specific keys
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.box as 'shape0']: ReferenceType(Box, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.capsule as 'shape1']: ReferenceType(Capsule, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.compoundShape as 'shape2']: ReferenceType(CompoundShape, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.convexHull as 'shape3']: ReferenceType(ConvexHull, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.cylinder as 'shape4']: ReferenceType(Cylinder, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.heightMap as 'shape5']: ReferenceType(HeightMap, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.sphere as 'shape6']: ReferenceType(Sphere, undefined, true),
  /** Mainly for internal use. References to the specific shape instances based on the shape type */
  ['shape' + ShapeType.triangleMesh as 'shape7']: ReferenceType(TriangleMesh, undefined, true),

  /** Mainly for internal use. Used for tracking sleep islands */
  sleepVisitGeneration: NumberType(0, true),
  /** Mainly for internal use. Inverse mass of the body in kilograms. This is automatically derived from the body's mass. */
  inverseMass: NumberType(0.0, true),
  /** Mainly for internal use. Computed local inverse inertia tensor of the body. This is automatically updated when the body's shape changes (after commitChanged is called) */
  computedLocalInverseInertia: ChildType(Mat3, undefined, true),
  /** Mainly for internal use. Computed world inverse inertia tensor of the body. This is automatically updated when the body's shape, position or orientation changes (after commitChanged is called) */
  computedWorldInverseInertia: ChildType(Mat3, undefined, true),
  // colliderType: NumberType(ColliderType.resolveContact) as PropertyDefinition<ColliderType, true>,
  /** Mainly for internal use. Accumulated linear forces applied to the body. Typically you would use applyForce or applyImpulse instead of directly modifying this property. */
  linearForces: ChildType(Vec3, undefined, true),
  /** Mainly for internal use. Accumulated angular forces applied to the body.Typically you would use applyForce or applyImpulse instead of directly modifying this property. */
  angularForces: ChildType(Vec3, undefined, true),
  /** Mainly for internal use. Copy of the body used to check what has changed when commiting changes. */
  copyForDiff: LazyReferenceType<Body>((() => Body) as () => never),

  /** Mainly for internal use. A linked list of contact pair references for the body, to allow us to quickly destroy them when the body is destroyed. */
  firstPotentialPairEdge: LazyReferenceType<BodyPairEdge>((() => BodyPairEdge) as () => never),
  /** Mainly for internal use. A linked list of constraint pair references for the body, to allow us to quickly destroy them when the body is destroyed. */
  firstPotentialConstraintPairEdge: LazyReferenceType<ConstraintPairEdge>((() => ConstraintPairEdge) as () => never),
});

const afterConstructorCode = `
  this.world = null;
`;

export class Body extends createClass<Body>({ afterConstructorCode })<
  typeof bodyProps,
  DerivePropertyDefinitionMapInput<ConvertedInputPropertyDefinitionMap<typeof bodyProps>> & { shape: Shape; world?: World | null }
>(bodyProps) {
  declare world: World | null;

  /** The current shape of the body. */
  get shape(): Shape | null {
    return this['shape' + this.shapeType as keyof typeof this] as Shape | null;
  }

  set shape(newShape: Shape) {
    this.setShape(newShape, Boolean(newShape));
  }

  /** Mainly for internal use. Sets the shape of the body. Typically you should use body.shape = newShape; */
  setShape(newShape: Shape | null, shouldUpdateBody = true) {
    // shape0 -> shapeX setters, they are of monomorph ReferenceType
    (this['shape' + this.shapeType as keyof typeof this] as (Shape | null)) = null;
    if (newShape) {
      (this['shape' + newShape.type as keyof typeof this] as (Shape | null)) = newShape;
      this.shapeType = newShape.type;

      // if a triangle mesh is missing its computed volume and inertia tensor, and that body is dynamic,
      // we create a convex hull to estimate those properties
      if (newShape.type === ShapeType.triangleMesh && this.type === BodyType.dynamic && !(newShape as TriangleMesh).computedVolume) {
        const float32Array = new Float32Array(newShape.vertexPositions.length * 3);
        let index = 0;
        for (const vertexPosition of newShape.vertexPositions) {
          float32Array[index++] = vertexPosition.x;
          float32Array[index++] = vertexPosition.y;
          float32Array[index++] = vertexPosition.z;
        }
        const hull = this.world!.triangleMeshBuilder.convexHullBuilder.buildFromPoints(
          float32Array,
          0.02,
          1e-3,
          Infinity,
          Infinity
        );
        newShape.computedVolume = hull.computedVolume;
        newShape.inertia.copy(hull.inertia);
      }
    }
    if (shouldUpdateBody) {
      updateBody(this);
    }
  }

  // physics integration functions

  /**
   * Mainly for internal use. Integrates the linear velocity of a body
   */
  applyLinearVelocityIntegration(timeStepSizeSeconds: number) {
    // this.previousComputedCenterOfMassPosition.copy(this.computedCenterOfMassPosition);
    this.copyForDiff!.computedCenterOfMassPosition.copy(this.computedCenterOfMassPosition);
    this.computedCenterOfMassPosition.addScaled(this.linearVelocity, timeStepSizeSeconds);
  }

  applyAngularVelocityIntegration(timeStepSizeSeconds: number) {
    rotationVector.scaleVector(this.angularVelocity, timeStepSizeSeconds);

    // if the rotation is very small, just skip it
    const angle = rotationVector.length();
    if (angle > 1e-6) {
      // create a quaternion using axis angle from the rotation vector

      axis.scaleVector(rotationVector, 1 / angle);

      rotationQuaternion.setAxisAngle(axis, angle);

      // multiply the orientation by the rotation quaternion
      // this.previousOrientation.copy(this.orientation);
      this.copyForDiff!.orientation.copy(this.orientation);
      this.orientation.multiplyQuats(rotationQuaternion, this.orientation);

      // normalize the orientation
      this.orientation.normalize();
    }
  }

  /**
   * Mainly for internal use. Applies gravity to a body
   */
  applyAccelerationIntegration(
    timeStepSizeSeconds: number,
    gravity: Vec3,
    isGravityEnabled: boolean,
    linearDamping: number,
    angularDamping: number,
    maxLinearSpeed: number,
    maxLinearSpeedSquared: number,
    maxAngularSpeed: number,
    maxAngularSpeedSquared: number
  ) {
    accelerationDueToForces.scaleVector(this.linearForces, this.inverseMass);
    if (isGravityEnabled) {
      accelerationDueToGravity.scaleVector(gravity, this.gravityScale);
      linearAcceleration.addVectors(accelerationDueToForces, accelerationDueToGravity);
    }
    this.linearVelocity.addScaled(linearAcceleration, timeStepSizeSeconds);
    this.dampLinearVelocity(timeStepSizeSeconds, this.linearDamping < 0 ? linearDamping : this.linearDamping);
    this.clampLinearVelocity(maxLinearSpeed, maxLinearSpeedSquared);

    this.computeEffectiveInverseInertiaVector(angularAcceleration, this.orientation, this.angularForces);
    this.angularVelocity.addScaled(angularAcceleration, timeStepSizeSeconds);
    this.dampAngularVelocity(timeStepSizeSeconds, this.angularDamping < 0 ? angularDamping : this.angularDamping);
    this.clampAngularVelocity(maxAngularSpeed, maxAngularSpeedSquared);
  }

  // physics solve functions

  /**
   * Mainly for internal use. Subtracts a rotation delta from the body's orientation.
   */
  subRotationDelta(rotationDelta: Vec3): void {
    const angle = rotationDelta.length();
    if (angle <= 1e-6) {
      return;
    }

    axis.scaleVector(rotationDelta, 1 / angle);
    quaternionDelta.setAxisAngle(axis, -angle);
    this.orientation.multiplyQuats(quaternionDelta, this.orientation);
    this.orientation.normalize();
  }

  addRotationDelta(rotationDelta: Vec3): void {
    const angle = rotationDelta.length();
    if (angle <= 1e-6) {
      return;
    }

    axis.scaleVector(rotationDelta, 1 / angle);
    quaternionDelta.setAxisAngle(axis, +angle);
    this.orientation.multiplyQuats(quaternionDelta, this.orientation);
    this.orientation.normalize();
  }

  /** Mainly for internal use. Applies a rotation impulse to the body. */
  addRotationPositionImpulse(impulse: Vec3, inverseEffectiveMass: Mat3) {
    rotationDelta.transformVectorFromMat3(impulse, inverseEffectiveMass);
    this.addRotationDelta(rotationDelta);
  }

  /** Mainly for internal use. Subtracts a rotation impulse from the body's orientation. */
  subRotationPositionImpulse(impulse: Vec3, inverseEffectiveMass: Mat3) {
    rotationDelta.transformVectorFromMat3(impulse, inverseEffectiveMass);
    this.subRotationDelta(rotationDelta);
  }

  /** Computes the velocity of a point on the body, mainly for internal use but can be useful for spawning debris with the right velocity as well. */
  computePointVelocity(out: Vec3, point: Vec3) {
    out.crossVectors(point, this.angularVelocity);
    out.subtractVectors(this.linearVelocity, out);
  }

  /** Mainly for internal use. Computes the effective inverse inertia vector of the body. */
  computeEffectiveInverseInertiaVector(out: Vec3, rotation: Quat, axis: Vec3): void {
    // mask out the degrees of freedom that are not allowed

    // TODO: this is a placeholder, we should mask out the degrees of freedom that are not allowed
    angularDofsMask.set({ x: 1, y: 1, z: 1 });

    maskedAxis.multiplyVectors(axis, angularDofsMask);

    // multiply the vector by the inverse inertia

    rotationMatrix.fromQuat(rotation); // TODO: add inertia rotation at some point

    inverseRotationMatrix.transposeMatrix(rotationMatrix); // TODO: is transpose okay here? or invert?

    rotatedMaskedAxis.transformVectorFromMat3(maskedAxis, inverseRotationMatrix);
    rotatedMaskedAxis.transformVectorFromMat3(rotatedMaskedAxis, this.computedLocalInverseInertia);
    rotatedMaskedAxis.transformVectorFromMat3(rotatedMaskedAxis, rotationMatrix);

    out.multiplyVectors(rotatedMaskedAxis, angularDofsMask);
  }

  // TODO: avoid transforms when not necessary (eg, no change in orientation, no change in computedLocalInverseInertia)
  /** Mainly for internal use. Computes the inverse inertia tensor of the body. */
  computeInverseInertiaTensor(out: Mat3): void {
    transformTensor(this.computedWorldInverseInertia, this.computedLocalInverseInertia, this.orientation);
    out.copy(this.computedWorldInverseInertia);
  }

  /** Mainly for internal use. Computes the velocity of a point relative to the center of mass. */
  computeVelocityOfPointRelativeToCenterOfMass(out: Vec3, point: Vec3): void {
    out.crossVectors(this.angularVelocity, point);
    out.addVector(this.linearVelocity);
  }

  /** Mainly for internal use. Computes the inverse effective mass of the body in a given direction. */
  computeInverseEffectiveMass(direction: Vec3) {
    angularInverseMass.transformVectorFromMat3(direction, this.computedWorldInverseInertia);
    return this.inverseMass + angularInverseMass.dot(direction);
  }

  // velocity transformation functions

  /** Mainly for internal use. Damps the linear velocity of the body. */
  dampLinearVelocity(timeStepSizeSeconds: number, linearDamping: number) {
    this.linearVelocity.scale(Math.max(0, 1 - linearDamping * timeStepSizeSeconds));
  }

  /** Mainly for internal use. Damps the angular velocity of the body. */
  dampAngularVelocity(timeStepSizeSeconds: number, angularDamping: number) {
    this.angularVelocity.scale(Math.max(0, 1 - angularDamping * timeStepSizeSeconds));
  }

  /** Mainly for internal use. Clamps the linear velocity of the body. */
  clampLinearVelocity(maxSpeed: number, maxSpeedSquared: number) {
    const squaredLinearSpeed = this.linearVelocity.squaredLength();
    if (squaredLinearSpeed > maxSpeedSquared) {
      this.linearVelocity.scale(maxSpeed / Math.sqrt(squaredLinearSpeed));
    }
  }

  /** Mainly for internal use. Clamps the angular velocity of the body. */
  clampAngularVelocity(maxSpeed: number, maxSpeedSquared: number) {
    const squaredAngularSpeed = this.angularVelocity.squaredLength();
    if (squaredAngularSpeed > maxSpeedSquared) {
      this.angularVelocity.scale(maxSpeed / Math.sqrt(squaredAngularSpeed));
    }
  }

  // physics collision functions

  /** Mainly for internal use. Computes the supporting face of the body in a given direction. */
  computeSupportingFace(out: Face, subShapeId: number, direction: Vec3, baseOffset: Vec3): void {
    if (!this.shape) {
      throw new Error("Body does not have a shape");
    }

    centerOfMassTransform.fromRotationTranslation(this.orientation, this.computedCenterOfMassPosition);
    negatedBaseOffset.negateVector(baseOffset);
    centerOfMassTransform.postTranslated(negatedBaseOffset);
    centerOfMassTransform.multiply3x3Transposed(localDirection, direction);
    this.shape.computeSupportingFace(out, subShapeId, localDirection, 1, centerOfMassTransform);
  }

  /** Mainly for internal use. Computes the world space surface normal of the body at a given position. */
  computeWorldSpaceSurfaceNormal(outWorldSpaceNormal: Vec3, inWorldSpacePosition: Vec3, subShapeId?: number): void {
    // get world to local transform
    worldToLocalTransform.fromInverseRotationAndTranslation(this.orientation, this.computedCenterOfMassPosition);

    // transform position from world space to local space
    inLocalSurfacePosition.transformVectorFromMat4(inWorldSpacePosition, worldToLocalTransform.matrix); // local space position

    // get surface normal in local space
    this.shape!.computeSurfaceNormal(outWorldSpaceNormal, inLocalSurfacePosition, subShapeId);

    // transform surface normal from local space to world space
    worldToLocalTransform.inverseRotateVector(outWorldSpaceNormal, outWorldSpaceNormal);

    // normalize surface normal
    outWorldSpaceNormal.normalize();
  }

  // diff functions

  /** Mainly for internal use. Checks if the body has changed since the last commit. */
  hasChanged() {
    return (
      this.copyForDiff !== null &&
      (this.position.notEquals(this.copyForDiff.position) ||
        this.orientation.notEquals(this.copyForDiff.orientation) ||
        this.mass !== this.copyForDiff.mass ||
        this.density !== this.copyForDiff.density ||
        this.shape !== this.copyForDiff.shape ||
        this.type !== this.copyForDiff.type)
    );
  }

  /** Commits the changes of the body, you should call this after changing the position, orientation or mass properties */
  commitChanges() {
    if (this.hasChanged()) {
      updateBody(this);
    }
  }

  // impulse and force functions

  /** Applies a linear force to the body. */
  applyLinearForce(force: Vec3) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    this.linearForces.addVectors(this.linearForces, force);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Applies an angular force to the body. */
  applyAngularForce(force: Vec3) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    this.angularForces.addVectors(this.angularForces, force);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Applies a force to the body at a given point. useLocalFrame determines if the point is in local or world space (defaults to world space). */
  applyForce(force: Vec3, point: Vec3, useLocalFrame: boolean = false) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    if (useLocalFrame) {
      isometry.fromRotationAndTranslation(this.orientation, this.computedCenterOfMassPosition);
      forcePointInWorldSpace.transformVectorFromMat4(point, isometry.matrix);
      momentArm.subtractVectors(forcePointInWorldSpace, this.computedCenterOfMassPosition);
    } else {
      momentArm.subtractVectors(point, this.computedCenterOfMassPosition);
    }

    torque.crossVectors(momentArm, force);
    this.angularForces.addVectors(this.angularForces, torque);

    this.linearForces.addVectors(this.linearForces, force);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Applies a linear impulse to the body. */
  applyLinearImpulse(impulse: Vec3) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    deltaVelocity.scaleVector(impulse, this.inverseMass);
    this.linearVelocity.addVectors(this.linearVelocity, deltaVelocity);
    this.clampLinearVelocity(this.world!.options.maxLinearSpeed, this.world!.maxLinearSpeedSquared);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Applies an angular impulse to the body. */
  applyAngularImpulse(impulse: Vec3) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    deltaSpin.transformVectorFromMat3(impulse, this.computedWorldInverseInertia);
    this.angularVelocity.addVectors(this.angularVelocity, deltaSpin);
    this.clampAngularVelocity(this.world!.options.maxAngularSpeed, this.world!.maxAngularSpeedSquared);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Applies an impulse to the body at a given point. useLocalFrame determines if the point is in local or world space (defaults to world space). */
  applyImpulse(impulse: Vec3, point: Vec3, useLocalFrame: boolean = false) {
    if (this.type !== BodyType.dynamic) {
      return;
    }

    if (useLocalFrame) {
      isometry.fromRotationAndTranslation(this.orientation, this.computedCenterOfMassPosition);
      impulsePointInWorldSpace.transformVectorFromMat4(point, isometry.matrix);
      momentArm.subtractVectors(impulsePointInWorldSpace, this.computedCenterOfMassPosition);
    } else {
      momentArm.subtractVectors(point, this.computedCenterOfMassPosition);
    }

    deltaVelocity.scaleVector(impulse, this.inverseMass);
    this.linearVelocity.addVectors(this.linearVelocity, deltaVelocity);
    this.clampLinearVelocity(this.world!.options.maxLinearSpeed, this.world!.maxLinearSpeedSquared);

    torque.crossVectors(momentArm, impulse);
    deltaSpin.transformVectorFromMat3(torque, this.computedWorldInverseInertia);
    this.angularVelocity.addVectors(this.angularVelocity, deltaSpin);
    this.clampAngularVelocity(this.world!.options.maxAngularSpeed, this.world!.maxAngularSpeedSquared);

    if (this.isSleeping && this.isSleepingEnabled) {
      this.isSleeping = false;
      this.timeWithoutMoving = 0;
    }
  }

  /** Clears the linear forces applied to the body. */
  clearLinearForces() {
    this.linearForces.zero();
  }

  /** Clears the angular forces applied to the body. */
  clearAngularForces() {
    this.angularForces.zero();
  }

  /** Clears both linear and angular forces applied to the body. */
  clearForces() {
    this.linearForces.zero();
    this.angularForces.zero();
  }

  // sleep functions

  /** Mainly for internal use.Checks if the body is ready to sleep based on the sleep time threshold. */
  isReadyToSleep(sleepTimeThreshold: number) {
    return this.type !== BodyType.dynamic || this.timeWithoutMoving >= sleepTimeThreshold;
  }

  sleep() {
    if (this.type !== BodyType.dynamic) {
      return;
    }
    this.isSleeping = true;
  }

  wakeUp() {
    this.world!.sleepModule.wakeBodyUp(this);
  }

  markBodyAsDirty() {
    if (this.type === BodyType.static) {
      this.world!.broadphase.markStaticBodyAsDirty(this as WithPool<this>);
      return;
    }
    this.world!.broadphase.markDynamicBodyAsDirty(this as WithPool<this>);
  }

  updateCenterOfMassPosition() {
    shapeCenterOfMassInLocalSpace.copy(this.shape!.computedCenterOfMass);
    shapeCenterOfMassInLocalSpace.transformByQuat(this.orientation);
    this.computedCenterOfMassPosition.addVectors(this.position, shapeCenterOfMassInLocalSpace);
  }

  updateWorldBounds() {
    this.shape!.computeWorldBounds(this.computedBounds, this.computedCenterOfMassPosition, this.orientation);
  }
}

const oldCreate = Body.create;
Body.create = function () {
  const data = arguments[0];
  const body = oldCreate.apply(this, arguments as any);
  body.orientation.normalize();
  // body.previousComputedCenterOfMassPosition.copy(body.position);
  // body.previousOrientation.copy(body.orientation);

  if (data.world) {
    body.world = data.world;
    if (!('friction' in data)) {
      body.friction = data.world.options.friction;
    }
    if (!('restitution' in data)) {
      body.restitution = data.world.options.restitution;
    }
  }
  if (data.shape) {
    // setter
    body.shape = data.shape;
  }
  return body;
};

const forcePointInWorldSpace = /*@__PURE__*/ Vec3.create();
const impulsePointInWorldSpace = /*@__PURE__*/ Vec3.create();
const angularDofsMask = /*@__PURE__*/ Vec3.create();
const maskedAxis = /*@__PURE__*/ Vec3.create();
const rotationMatrix = /*@__PURE__*/ Mat3.create();
const inverseRotationMatrix = /*@__PURE__*/ Mat3.create();
const rotatedMaskedAxis = /*@__PURE__*/ Vec3.create();

const deltaSpin = /*@__PURE__*/ Vec3.create();
const torque = /*@__PURE__*/ Vec3.create();
const momentArm = /*@__PURE__*/ Vec3.create();
const deltaVelocity = /*@__PURE__*/ Vec3.create();
const angularInverseMass = /*@__PURE__*/ Vec3.create();
const rotationDelta = /*@__PURE__*/ Vec3.create();
const isometry = /*@__PURE__*/ Isometry.create();

function updateMassProperties(body: Body) {
  if (body.type === BodyType.static) {
    body.density = Infinity;
    body.mass = Infinity;
    body.inverseMass = 0;
    body.computedLocalInverseInertia.zero();
    body.computedWorldInverseInertia.zero();
    return;
  }

  if (!body.shape) {
    throw new Error("DynamicBody.computeMassProperties: shape must be set");
  }

  const volume = body.shape.computedVolume;

  // use default density if neither is specified
  if (body.mass === 0 && body.density === 0) {
    body.density = 1000;
    body.mass = volume * body.density;
  }
  // derive density if mass is specified and density isn't
  else if (body.density === 0) {
    body.density = body.mass / volume;
  }
  // derive mass
  else {
    body.mass = volume * body.density;
  }

  body.inverseMass = 1 / body.mass;
  body.shape.computeInverseInertiaTensor(body.computedLocalInverseInertia, body.mass);
  transformTensor(body.computedWorldInverseInertia, body.computedLocalInverseInertia, body.orientation);
}

export function updateBody(body: Body, updateBroadphase = true) {
  updateMassProperties(body);
  body.updateCenterOfMassPosition();
  body.updateWorldBounds();

  // the world typically marks bodies as dirty when moving them. when bodies are moved by the dev and they call commitChanges(),
  if (updateBroadphase) {
    body.markBodyAsDirty();
  }
}
