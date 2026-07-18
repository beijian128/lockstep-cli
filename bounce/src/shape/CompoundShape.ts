import {
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  ReferenceListType,
  props,
} from "monomorph";
import { ConvexShape, ConvexShapeInterface, Shape, ShapeCollectionInterface, ShapeType } from "./Shape";
import type { World } from "../world";
import { Aabb } from "./Aabb";
import { BasicTransform } from "../math/BasicTransform";
import { Vec3 } from "../math/Vec3";
import { Sphere } from "./Sphere";
import { Box } from "./Box";
import { Mat4 } from "../math/Mat4";
import { Face } from "../physics/manifold/Face";
import { Mat3 } from "../math/Mat3";
import { Isometry } from "../math/Isometry";
import { Quat } from "../math/Quat";
import { TransformedShape } from "./TransformedShape";
import ConvexHull from "./ConvexHull";
import { Cylinder } from "./Cylinder";
import { Capsule } from "./Capsule";

const cumulativeInertia = /*@__PURE__*/ Mat3.create();
const inertia = /*@__PURE__*/ Mat3.create();
const rotationMatrix = /*@__PURE__*/ Mat3.create();
const tempMatrixA = /*@__PURE__*/ Mat3.create();
const tempMatrixB = /*@__PURE__*/ Mat3.create();
const tempMatrixC = /*@__PURE__*/ Mat3.create();

const innerBounds = /*@__PURE__*/ Aabb.create();
const isometry = /*@__PURE__*/ Isometry.create();

const transformedCenterOfMass = /*@__PURE__*/ Vec3.create();

const transformSubshapeToCompound = /*@__PURE__*/ Isometry.create();
const subShapeDirection = /*@__PURE__*/ Vec3.create();
const subShapeToWorld = /*@__PURE__*/ Isometry.create();

const compoundShapeProps = props({
  computedCenterOfMass: ChildType(Vec3, {}, true),
  computedVolume: NumberType(0.0, true),
  computedAabb: ChildType(Aabb, {}, true),
  copyForDiff: LazyReferenceType<CompoundShape>((() => CompoundShape) as () => never),
  shapes: ReferenceListType(TransformedShape),
});

const afterConstructorCode = `
  this.world = null;
`;

const tempTransform = /*@__PURE__*/ BasicTransform.create();

export class CompoundShape
  extends createClass<CompoundShape>({ afterConstructorCode })(compoundShapeProps)
  implements ShapeCollectionInterface
{
  type: ShapeType.compoundShape = ShapeType.compoundShape;

  declare world: World | null;

  walkShapes(onShapeFound: (shape: ConvexShape, transform: BasicTransform) => boolean | undefined | void) {
    for (const shapeObj of this.shapes) {
      const shape = shapeObj.shape as ConvexShape;
      const transform = shapeObj.transform as BasicTransform;
      tempTransform.copy(transform);
      tempTransform.position.addVector(this.computedCenterOfMass);

      if (onShapeFound(shape as ConvexShape, tempTransform)) {
        return;
      }
    }
  }

  computeNumShapes() {
    return this.shapes.length;
  }

  getShapeAtIndex(index: number) {
    const shape = this.shapes.getAtIndex(index);
    if (shape === null) {
      throw new Error(`Shape at index ${index} not found in compound shape.`);
    }
    return shape;
  }

  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    transformCompoundToWorld: Mat4
  ): void {
    // transform the direction from compound space to subshape space. we have the subshape's translation and rotation
    const { shape, transform } = this.getShapeAtIndex(subShapeID) as { shape: Shape; transform: BasicTransform };
    const translation = transform.position;
    const rotation = transform.rotation;
    transformSubshapeToCompound.fromRotationAndTranslation(rotation, translation);
    transformSubshapeToCompound.matrix.multiply3x3Transposed(subShapeDirection, direction);
    // get the subShapeToWorld transform which is just the product of the compoundToWorld and subshapeToCompound transforms
    subShapeToWorld.matrix.multiplyMatrices(transformCompoundToWorld, transformSubshapeToCompound.matrix);
    // TODO: account for subShapeID in case we allow recursive compound shapes
    shape.computeSupportingFace(out, subShapeID, subShapeDirection, scale, subShapeToWorld.matrix);
  }

  computeInertiaTensor(out: Mat3, totalMass: number): void {
    // init the cumulative mass and inertia

    let cumulativeMass = 0;
    cumulativeInertia.zero();

    const totalVolume = this.computedVolume;

    for (const shapeObj of this.shapes) {
      const shape = shapeObj.shape as ConvexShape;
      const transform = shapeObj.transform;
      const translation = transform.position;
      const rotation = transform.rotation;

      const volume = shape.computedVolume;
      const mass = (volume / totalVolume) * totalMass;

      // get the shape inertia tensor
      shape.computeInertiaTensor(inertia, mass);

      // rotate the inertia tensor
      rotationMatrix.fromQuat(rotation);
      inertia.multiplyMat3s(rotationMatrix, inertia);
      inertia.multiplyMat3RightTransposed(rotationMatrix);

      tempMatrixA.identity();
      tempMatrixA.multiplyByScalar(translation.dot(translation));

      tempMatrixB.outerProduct(translation, translation);

      tempMatrixC.subtractMatrices(tempMatrixA, tempMatrixB);
      tempMatrixC.multiplyByScalar(mass);

      inertia.addMatrix(tempMatrixC);

      // accumulate the mass and inertia
      cumulativeMass += mass;
      cumulativeInertia.addMatrix(inertia);
    }

    // return the cumulative inertia tensor
    out.copy(cumulativeInertia);
  }

  computeInverseInertiaTensor(out: Mat3, mass: number): void {
    this.computeInertiaTensor(out, mass);
    out.invert();
  }

  computeWorldBounds(out: Aabb, translation: Vec3, rotation: Quat): void {
    // TODO: apply rotation if shape's center of mass is not at the origin?
    isometry.fromRotationAndTranslation(rotation, translation);
    out.transformAabb(this.computedAabb, isometry);
  }

  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void {
    if (subShapeId === undefined) {
      throw new Error("CompoundShape.computeSurfaceNormal requires a subShapeId");
    }

    const { shape, transform } = this.getShapeAtIndex(subShapeId) as { shape: ConvexShape; transform: BasicTransform };

    // transform the surface position from compound space to subshape space. we have the subshape's translation and rotation
    transformCompoundToSubshape.fromInverseRotationAndTranslation(transform.rotation, transform.position);
    subShapeSurfacePosition.transformVectorFromMat4(inLocalSurfacePosition, transformCompoundToSubshape.matrix);

    // get the surface normal in subshape space
    if (shape === undefined) {
      throw new Error(`CompoundShape.setView: shapeId ${subShapeId} not found in world`); // TODO: handle this better
    }
    shape.computeSurfaceNormal(out, subShapeSurfacePosition, subShapeId);

    // transform the surface normal from subshape space to compound space
    transformCompoundToSubshape.matrix.multiply3x3Transposed(out, out);
  }

  hasChanged() {
    // TODO: we don't support changes on transforms yet
    for (const shapeObj of this.shapes) {
      const hasChanged = (shapeObj.shape as ConvexShapeInterface).hasChanged();
      if (hasChanged) {
        return true;
      }
    }
    return false;
  }

  update() {
    updateShape(this);
  }

  commitChanges() {
    if (this.hasChanged()) {
      updateShape(this);
      // this.world?.updateBodyProperties();
    }
  }
}

function updateCenterOfMass(compound: CompoundShape) {
  // we simply average the centers of mass of the two shapes, applying the correct translation and rotation as we go
  compound.computedCenterOfMass.zero();

  for (const shapeObj of compound.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;

    const translation = transform.position;
    const rotation = transform.rotation;

    transformedCenterOfMass.applyQuatThenAddToVector(translation, rotation, shape.computedCenterOfMass);
    // compound.computedCenterOfMass.addVectors(compound.computedCenterOfMass, transformedCenterOfMass);
    compound.computedCenterOfMass.addVector(transformedCenterOfMass);
  }

  const numShapes = compound.computeNumShapes();
  compound.computedCenterOfMass.scale(1 / numShapes);
}

const oldCreate = CompoundShape.create;
CompoundShape.create = function () {
  const shape = oldCreate.apply(this, arguments as any);
  for (const shapeObj of shape.shapes) {
    const transform = shapeObj.transform as BasicTransform;
    transform.rotation.normalize();
  }
  updateShape(shape);
  return shape;
};

const transformCompoundToSubshape = /*@__PURE__*/ Isometry.create();
const subShapeSurfacePosition = /*@__PURE__*/ Vec3.create();

let volume = 0;
function addVolumeCallback(shape: Sphere | Box | ConvexHull | Cylinder | Capsule, transform: BasicTransform) {
  volume += shape.computedVolume;
  return false;
}

function updateVolume(shape: CompoundShape) {
  volume = 0;
  shape.walkShapes(addVolumeCallback);
  shape.computedVolume = volume;
}

function updateLocalBounds(compound: CompoundShape) {
  compound.computedAabb.min.zero();
  compound.computedAabb.max.zero();

  for (const shapeObj of compound.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;

    const translation = transform.position;
    const rotation = transform.rotation;
    isometry.fromRotationAndTranslation(rotation, translation);
    innerBounds.transformAabb(shape.computedAabb, isometry);
    compound.computedAabb.unionAabb(innerBounds);
  }
}

function updateCopyForDiff(shape: CompoundShape) {
  for (const shapeObj of shape.shapes) {
    const subShape = shapeObj.shape as ConvexShape;
    // @ts-ignore
    subShape.copyForDiff!.copy(subShape);
    subShape.copyForDiff!.copyForDiff = null;
  }
}

function updateShape(shape: CompoundShape) {
  updateCopyForDiff(shape);
  updateCenterOfMass(shape);
  updateVolume(shape);
  updateLocalBounds(shape);
}
