import {
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { Vec3 } from "../math/Vec3";
import { ConvexShapeInterface, ShapeType } from "./Shape";
import { Quat } from "../math/Quat";
import { Aabb } from "./Aabb";
import { Face } from "../physics/manifold/Face";
import { Mat4 } from "../math/Mat4";
import { Mat3 } from "../math/Mat3";
import { Isometry } from "../math/Isometry";
import { SupportMode, SupportShapeWithConvexRadius } from "./Convex";
import type { World } from "../world";

const scaledHalfExtent = /*@__PURE__*/ Vec3.create();
const halfExtent = /*@__PURE__*/ Vec3.create();
const convexRadiusVector = /*@__PURE__*/ Vec3.create();
const reducedHalfExtent = /*@__PURE__*/ Vec3.create();
const negatedScaledHalfExtent = /*@__PURE__*/ Vec3.create();
const box = /*@__PURE__*/ Aabb.create();

const isometry = /*@__PURE__*/ Isometry.create();

const absLocalSurfacePosition = /*@__PURE__*/ Vec3.create();
const tempVector = /*@__PURE__*/ Vec3.create();

const defaultConvexRadius = 0.05; // Default convex radius for box shapes

const boxSupportProps = props({
  convexRadius: defaultConvexRadius,
  // TODO: cannot used undefined default for this, possibly due to it being used as a deeply nested prop
  computedAabb: ChildType(Aabb, {}, true),
});

export class BoxSupport extends createClass<BoxSupport>()(boxSupportProps) {
  computeSupport(out: Vec3, direction: Vec3): void {
    this.computedAabb.computeSupport(out, direction);
  }

  getConvexRadius(): number {
    return this.convexRadius;
  }
}

const boxProps = props({
  computedCenterOfMass: ChildType(Vec3, undefined, true),
  computedVolume: NumberType(0.0, true),
  computedAabb: ChildType(Aabb, undefined, true),
  convexRadius: defaultConvexRadius,
  width: 0.0,
  height: 0.0,
  depth: 0.0,
  boxSupport: ChildType(BoxSupport, undefined, true),
  copyForDiff: LazyReferenceType<Box>((() => Box) as () => never),
});

const afterConstructorCode = `
  this.world = null;
`;

export class Box
  extends createClass<Box>({ afterConstructorCode })(boxProps)
  implements ConvexShapeInterface
{
  type: ShapeType.box = ShapeType.box;

  declare world: World | null;

  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius {
    // Scale our half extents
    halfExtent.x = this.width * 0.5;
    halfExtent.y = this.height * 0.5;
    halfExtent.z = this.depth * 0.5;
    scaledHalfExtent.scaleVector(halfExtent, scale);

    switch (mode) {
      case SupportMode.IncludeConvexRadius: {
        // Make box out of our half extents
        const out = this.boxSupport;
        out.computedAabb.min.negateVector(scaledHalfExtent);
        out.computedAabb.max.copy(scaledHalfExtent);
        out.convexRadius = 0;
        return out;
      }

      case SupportMode.ExcludeConvexRadius: {
        // Reduce the box by our convex radius
        // TODO: could this be a bug in their code? this never lets convex radius grow past the default
        const convexRadius = Math.min(this.convexRadius * Math.abs(scale), defaultConvexRadius);
        convexRadiusVector.replicate(convexRadius);
        reducedHalfExtent.subtractVectors(scaledHalfExtent, convexRadiusVector);

        const out = this.boxSupport;
        out.computedAabb.min.negateVector(reducedHalfExtent);
        out.computedAabb.max.copy(reducedHalfExtent);
        out.convexRadius = convexRadius;
        return out;
      }

      default: {
        throw new Error(`Invalid support mode: ${mode}`);
      }
    }
  }

  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    centerOfMassTransform: Mat4
  ): void {
    scale = Math.abs(scale);

    halfExtent.set({ x: this.width * 0.5, y: this.height * 0.5, z: this.depth * 0.5 });

    scaledHalfExtent.scaleVector(halfExtent, scale);

    negatedScaledHalfExtent.negateVector(scaledHalfExtent);

    box.set({ min: negatedScaledHalfExtent, max: scaledHalfExtent });
    box.computeSupportingFace(out, direction);

    if (out.numVertices > 4) {
      throw new Error("Box face has more than 4 vertices");
    }

    // transform to world space
    out.transform(centerOfMassTransform);
  }

  computeInertiaTensor(out: Mat3, mass: number): void {
    const widthSquared = this.width * this.width;
    const heightSquared = this.height * this.height;
    const depthSquared = this.depth * this.depth;

    out.fromArray([
      (mass * (heightSquared + depthSquared)) / 12,
      0,
      0,
      0,
      (mass * (widthSquared + depthSquared)) / 12,
      0,
      0,
      0,
      (mass * (widthSquared + heightSquared)) / 12,
    ]);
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

  hasChanged() {
    return (
      this.copyForDiff !== null &&
      (this.width !== this.copyForDiff.width ||
        this.height !== this.copyForDiff.height ||
        this.depth !== this.copyForDiff.depth)
    );
  }

  commitChanges() {
    if (this.hasChanged()) {
      updateShape(this);
      // this.world?.updateBodyProperties();
    }
  }

  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3): void {
    // Get component that is closest to the surface of the box

    absLocalSurfacePosition.absVector(inLocalSurfacePosition);
    halfExtent.set({ x: this.width * 0.5, y: this.height * 0.5, z: this.depth * 0.5 });
    tempVector.subtractVectors(absLocalSurfacePosition, halfExtent);
    tempVector.absVector(tempVector);
    const index = tempVector.computeLowestComponentIndex();

    // Calculate normal
    out.zero();
    const component = inLocalSurfacePosition.getComponentAtIndex(index);
    out.setComponentAtIndex(index, component > 0 ? 1 : -1);
  }
}

const oldCreate = Box.create;
Box.create = function () {
  const shape = oldCreate.apply(this, arguments as any);
  updateShape(shape);
  return shape;
};

function updateCopyForDiff(shape: Box) {
  if (shape.copyForDiff) {
    shape.copyForDiff.copy(shape);
    shape.copyForDiff.copyForDiff = null;
  }
}

function updateCenterOfMass(shape: Box) {
  shape.computedCenterOfMass.zero();
}

function updateVolume(shape: Box) {
  shape.computedVolume = shape.width * shape.height * shape.depth;
}

function updateLocalBounds(shape: Box) {
  halfExtent.set({ x: shape.width * 0.5, y: shape.height * 0.5, z: shape.depth * 0.5 });
  shape.computedAabb.min.negateVector(halfExtent);
  shape.computedAabb.max.copy(halfExtent);
}

function updateShape(shape: Box) {
  updateCopyForDiff(shape);
  updateCenterOfMass(shape);
  updateVolume(shape);
  updateLocalBounds(shape);
}
