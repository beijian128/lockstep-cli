import { Aabb } from "./Aabb";
import { Face } from "../physics/manifold/Face";
import { Mat3 } from "../math/Mat3";
import { Mat4 } from "../math/Mat4";
import { Quat } from "../math/Quat";
import { Vec3 } from "../math/Vec3";
import { Sphere } from "./Sphere";
import { Box } from "./Box";
import { SupportMode, SupportShapeWithConvexRadius } from "./Convex";
import { CompoundShape } from "./CompoundShape";
import { HeightMap } from "./HeightMap";
import ConvexHull from "./ConvexHull";
import { Cylinder } from "./Cylinder";
import { TriangleMesh } from "./TriangleMesh";
import { Capsule } from "./Capsule";
import { WithPool } from "monomorph";

export const enum ShapeType {
  box,
  capsule,
  compoundShape,
  convexHull,
  cylinder,
  heightMap,
  sphere,
  triangleMesh,
}

export type ConvexShape = Box | Capsule | ConvexHull | Cylinder | Sphere;
export type ShapeCollection = CompoundShape | HeightMap | TriangleMesh;
export type Shape = ConvexShape | ShapeCollection;
export type StaticShape = Shape;
export type DynamicShape = Exclude<Shape, HeightMap>;
export type KinematicShape = Exclude<Shape, HeightMap>;

export type ConvexShapeInterface = {
  type: ShapeType.box | ShapeType.capsule | ShapeType.convexHull | ShapeType.cylinder | ShapeType.sphere;

  // for transform-dependent shape properties
  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius;
  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    centerOfMassTransform: Mat4
  ): void;
  computeInverseInertiaTensor(out: Mat3, mass: number): void;
  computeWorldBounds(out: Aabb, translation: Vec3, rotation: Quat): void;
  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void;

  // for "diffing"
  copyForDiff: WithPool<ConvexShape> | ConvexShape | null;
  commitChanges(): void;
  hasChanged(): boolean;
};

export type ShapeCollectionInterface = {
  type: ShapeType.compoundShape | ShapeType.heightMap | ShapeType.triangleMesh;

  // for transform-dependent shape properties
  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    centerOfMassTransform: Mat4
  ): void;
  computeInverseInertiaTensor(out: Mat3, mass: number): void;
  computeWorldBounds(out: Aabb, translation: Vec3, rotation: Quat): void;
  computeSurfaceNormal(out: Vec3, inLocalSurfacePosition: Vec3, subShapeId?: number): void;

  // for "diffing"
  copyForDiff: ShapeCollection | null;
  commitChanges(): void;
  hasChanged(): boolean;
};
