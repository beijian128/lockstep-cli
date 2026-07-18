import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Face } from "../../physics/manifold/Face";
import { PenetrationDepth, PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionResult, CollisionSettings, CollisionStatus } from "./collide";
import {
  ConvexRadiusObject,
  ConvexWithcomputeSupportShape,
  SupportMode,
  TransformedConvexShape,
} from "../../shape/Convex";
import { Body } from "../../physics/Body";

const result = CollisionResult.create({
  faceA: {
    numVertices: 0,
    buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
  },
  faceB: {
    numVertices: 0,
    buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
  },
});

const positionA = /*@__PURE__*/ Vec3.create();
const positionB = /*@__PURE__*/ Vec3.create();
const searchDirection = /*@__PURE__*/ Vec3.create();
const gjkResult = /*@__PURE__*/ PenetrationDepth.create();
const ab = /*@__PURE__*/ Vec3.create();
const transformedShapeA = /*@__PURE__*/ TransformedConvexShape.create();
const transformedShapeB = /*@__PURE__*/ TransformedConvexShape.create();
const convexObjectA = /*@__PURE__*/ ConvexRadiusObject.create();
const vectorAB = /*@__PURE__*/ Vec3.create();

const inverseIsometryA = /*@__PURE__*/ Isometry.create();
const isometryBToA = /*@__PURE__*/ Isometry.create();

const pointAB = /*@__PURE__*/ Vec3.create();
const penetrationAxisWorld = /*@__PURE__*/ Vec3.create();

// the results are in world space
export function collideConvexVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: ConvexWithcomputeSupportShape,
  shapeB: ConvexWithcomputeSupportShape,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
): void {
  result.reset();
  // @ts-ignore
  result.bodyA = bodyA;
  // @ts-ignore
  result.bodyB = bodyB;
  collector.body2 = bodyB;

  // get support functions that exclude convex radii
  const shapeAExcludingConvexRadius = shapeA.computeSupportShape(SupportMode.ExcludeConvexRadius, 1);
  const shapeBExcludingConvexRadius = shapeB.computeSupportShape(SupportMode.ExcludeConvexRadius, 1);

  // get convex radii, including the max separation distance
  const convexRadiusA = shapeAExcludingConvexRadius.getConvexRadius() + settings.maxSeparation;
  const convexRadiusB = shapeBExcludingConvexRadius.getConvexRadius();

  // create transformed convex objects
  transformedShapeA.transform.matrix.identity();
  transformedShapeA.object = shapeAExcludingConvexRadius;

  inverseIsometryA.matrix.invertMatrix(isometryA.matrix);
  isometryBToA.matrix.multiplyMatrices(inverseIsometryA.matrix, isometryB.matrix);

  isometryA.matrix.getTranslation(positionA);
  isometryBToA.matrix.getTranslation(positionB);
  vectorAB.subtractVectors(positionB, positionA);
  searchDirection.copy(vectorAB).normalize();
  if (searchDirection.isNearZero()) {
    searchDirection.fromArray([0, -1, 0]);
  }

  // transformedShapeB.transform.matrix.copy(isometryB.matrix);
  transformedShapeB.transform.matrix.copy(isometryBToA.matrix);
  transformedShapeB.object = shapeBExcludingConvexRadius;

  // collide shapes using GJK
  penetrationDepthModule.getPenetrationDepthStepGjk(
    gjkResult,
    transformedShapeA,
    transformedShapeB,
    convexRadiusA,
    convexRadiusB,
    searchDirection,
    settings.collisionTolerance
  );

  switch (gjkResult.status) {
    case CollisionStatus.Colliding: {
      const point1 = gjkResult.pointA;
      const point2 = gjkResult.pointB;
      const penetration_axis = gjkResult.penetrationAxis;

      // check if penetration is bigger than early out fraction
      pointAB.subtractVectors(point2, point1);
      const penetration_depth = pointAB.length() - settings.maxSeparation;
      if (-penetration_depth >= collector.getEarlyOutFraction()) {
        result.hasContact = false;
        collector.addMiss();
        return;
      }

      // correct pointA for the added separation distance
      const penetration_axis_len = penetration_axis.length();
      if (penetration_axis_len > 0.0) {
        point1.addScaled(penetration_axis, -(settings.maxSeparation / penetration_axis_len));
      }

      // convert to world space
      point1.transformByMat4(isometryA.matrix);
      point2.transformByMat4(isometryA.matrix);
      isometryA.matrix.multiply3x3(penetrationAxisWorld, penetration_axis);

      // create collision result
      result.subShapeIdA = subShapeIdA;
      result.subShapeIdB = subShapeIdB;
      result.hasContact = true;
      result.penetration = penetration_depth;
      result.contactPointA.copy(point1);
      result.contactPointB.copy(point2);
      result.normalA.copy(penetrationAxisWorld);

      // TODO: gather faces

      // notify the collector
      collector.addHit(result);
      return;
    }

    case CollisionStatus.NotColliding: {
      // definitive no penetration
      result.hasContact = false;
      collector.addMiss();
      return;
    }

    case CollisionStatus.Indeterminate: {
      // possible deep penetration, use EPA to check

      // get support functions that include convex radii
      const objectAIncludingConvexRadius = shapeA.computeSupportShape(SupportMode.IncludeConvexRadius, 1);
      const objectBIncludingConvexRadius = shapeB.computeSupportShape(SupportMode.IncludeConvexRadius, 1);

      // get transformed convex objects
      transformedShapeA.object = objectAIncludingConvexRadius;
      transformedShapeB.object = objectBIncludingConvexRadius;

      // add max separation distance to convex object A
      convexObjectA.setData(settings.maxSeparation, transformedShapeA);

      const hitFound = penetrationDepthModule.getPenetrationDepthStepEPA(
        convexObjectA,
        transformedShapeB,
        settings.penetrationTolerance,
        penetrationAxis,
        pointA,
        pointB
      );

      if (!hitFound) {
        // definitive no penetration
        result.hasContact = false;
        collector.addMiss();
        return;
      }

      // check if penetration is bigger than early out fraction
      pointAB.subtractVectors(pointB, pointA);
      const penetration_depth = pointAB.length() - settings.maxSeparation;
      if (-penetration_depth >= collector.getEarlyOutFraction()) {
        result.hasContact = false;
        collector.addMiss();
        return;
      }

      // correct pointA for the added separation distance
      const penetrationAxisLength = penetrationAxis.length();
      if (penetrationAxisLength > 0.0) {
        pointA.addScaled(penetrationAxis, -(settings.maxSeparation / penetrationAxisLength));
      }

      // convert to world space
      pointA.transformByMat4(isometryA.matrix);
      pointB.transformByMat4(isometryA.matrix);
      isometryA.matrix.multiply3x3(penetrationAxisWorld, penetrationAxis);

      // create collision result
      result.subShapeIdA = subShapeIdA;
      result.subShapeIdB = subShapeIdB;
      result.hasContact = true;
      result.penetration = penetration_depth;
      result.contactPointA.copy(pointA);
      result.contactPointB.copy(pointB);
      result.normalA.copy(penetrationAxisWorld);

      // TODO: gather faces

      // notify the collector
      collector.addHit(result);

      return;
    }

    default: {
      throw new Error(`Invalid status: ${gjkResult.status}`);
    }
  }
}

const penetrationAxis = /*@__PURE__*/ Vec3.create();
const pointA = /*@__PURE__*/ Vec3.create();
const pointB = /*@__PURE__*/ Vec3.create();
