import {
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { Vec3 } from "../math/Vec3";
import { Quat } from "../math/Quat";
import { Face } from "../physics/manifold/Face";
import { Mat4 } from "../math/Mat4";
import { Mat3 } from "../math/Mat3";
import { Aabb } from "./Aabb";
import { SupportMode, SupportShapeWithConvexRadius } from "./Convex";
import { ConvexShapeInterface, ShapeType } from "./Shape";
import type { World } from "../world";

const sphereNoConvexProps = props({
  radius: 0.0,
});

export class SphereNoConvex
  extends createClass<SphereNoConvex>()(sphereNoConvexProps)
  implements SupportShapeWithConvexRadius
{
  getConvexRadius(): number {
    return this.radius;
  }

  computeSupport(out: Vec3, direction: Vec3): void {
    out.zero();
  }
}

const sphereWithConvexProps = props({
  radius: 0.0,
});

export class SphereWithConvex
  extends createClass<SphereWithConvex>()(sphereWithConvexProps)
  implements SupportShapeWithConvexRadius
{
  getConvexRadius(): number {
    return 0;
  }

  computeSupport(out: Vec3, direction: Vec3): void {
    const directionLength = direction.length();
    if (directionLength > 0) {
      out.scaleVector(direction, this.radius / directionLength);
    } else {
      out.zero();
    }
  }
}

const sphereProps = props({
  computedCenterOfMass: ChildType(Vec3, undefined, true),
  computedVolume: NumberType(0.0, true),
  computedAabb: ChildType(Aabb, undefined, true),
  radius: 1.0,
  copyForDiff: LazyReferenceType<Sphere>((() => Sphere) as () => never),
  sphereNoConvex: ChildType(SphereNoConvex, undefined, true),
  sphereWithConvex: ChildType(SphereWithConvex, undefined, true),
});

const afterConstructorCode = `
  this.world = null;
`;

export class Sphere
  extends createClass<Sphere>({ afterConstructorCode })(sphereProps)
  implements ConvexShapeInterface
{
  type: ShapeType.sphere = ShapeType.sphere;

  declare world: World | null;

  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius {
    const scaled_radius = this.radius * scale;

    switch (mode) {
      case SupportMode.IncludeConvexRadius: {
        this.sphereWithConvex.radius = scaled_radius;
        return this.sphereWithConvex;
      }

      case SupportMode.ExcludeConvexRadius: {
        this.sphereNoConvex.radius = scaled_radius;
        return this.sphereNoConvex;
      }

      default: {
        throw new Error(`Invalid support mode ${mode}`);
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
    // no faces for a sphere
    out.clear();
  }

  computeInertiaTensor(out: Mat3, mass: number) {
    // assumptions:
    // 1. sphere's center-of-mass is at origin
    // 2. sphere is not transformed
    // 3. sphere has uniform density = 1
    const inertia = (2 / 5) * mass * this.radius * this.radius;
    out.fromArray([inertia, 0, 0, 0, inertia, 0, 0, 0, inertia]);
  }

  computeInverseInertiaTensor(out: Mat3, mass: number) {
    this.computeInertiaTensor(out, mass);
    out.invert();
  }

  computeWorldBounds(out: Aabb, translation: Vec3, rotation: Quat): void {
    // TODO: apply rotation if shape's center of mass is not at the origin?
    out.translateAabb(this.computedAabb, translation);
  }

  hasChanged() {
    return this.copyForDiff !== null && this.radius !== this.copyForDiff.radius;
  }

  commitChanges() {
    if (this.hasChanged()) {
      updateShape(this);
      // this.world?.updateBodyProperties();
    }
  }

  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void {
    // get the vector pointing from the center to the surface point
    out.subtractVectors(inLocalSurfacePosition, this.computedCenterOfMass);
    out.normalize();
  }
}

const oldCreate = Sphere.create;
Sphere.create = function () {
  const shape = oldCreate.apply(this, arguments as any);
  updateShape(shape);
  return shape;
};

function updateVolume(shape: Sphere) {
  shape.computedVolume = (4 / 3) * Math.PI * shape.radius * shape.radius * shape.radius;
}

function updateLocalBounds(shape: Sphere) {
  // TODO: apply rotation if shape's center of mass is not at the origin?
  shape.computedAabb.min.addScalarToVector(shape.computedCenterOfMass, -shape.radius);
  shape.computedAabb.max.addScalarToVector(shape.computedCenterOfMass, +shape.radius);
}

function updateCopyForDiff(shape: Sphere) {
  if (shape.copyForDiff) {
    shape.copyForDiff.copy(shape);
    shape.copyForDiff.copyForDiff = null;
  }
}

function updateCenterOfMass(shape: Sphere) {
  shape.computedCenterOfMass.zero();
}

function updateShape(shape: Sphere) {
  updateCopyForDiff(shape);
  updateCenterOfMass(shape);
  updateVolume(shape);
  updateLocalBounds(shape);
}
