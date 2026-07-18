import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Face } from "../../physics/manifold/Face";
import { findContactImp } from "../imp/findContactImp";
import { ImpResult, ImpStatus } from "../imp/imp";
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
const impResult = /*@__PURE__*/ ImpResult.create();
const ab = /*@__PURE__*/ Vec3.create();
const transformedShapeA = /*@__PURE__*/ TransformedConvexShape.create();
const transformedShapeB = /*@__PURE__*/ TransformedConvexShape.create();
const convexObjectA = /*@__PURE__*/ ConvexRadiusObject.create();
const vectorAB = /*@__PURE__*/ Vec3.create();

const inverseIsometryA = /*@__PURE__*/ Isometry.create();
const isometryBToA = /*@__PURE__*/ Isometry.create();

// the results are in world space
export function collideConvexVsConvexIMP(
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

  inverseIsometryA.matrix.invertMatrix(isometryA.matrix); // world > A
  isometryBToA.matrix.multiplyMatrices(inverseIsometryA.matrix, isometryB.matrix); // B > A

  isometryA.matrix.getTranslation(positionA);
  isometryBToA.matrix.getTranslation(positionB);
  vectorAB.subtractVectors(positionB, positionA); // B > A
  searchDirection.copy(vectorAB).normalize();
  if (searchDirection.isNearZero()) {
    searchDirection.fromArray([0, -1, 0]); // A > B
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
      // check if penetration is bigger than early out fraction
      pointAB.subtractVectors(gjkResult.pointB, gjkResult.pointA);
      const penetrationDepth = pointAB.length() - settings.maxSeparation;
      if (-penetrationDepth >= collector.getEarlyOutFraction()) {
        result.hasContact = false;
        collector.addMiss();
        return;
      }

      // correct pointA for the added separation distance
      const penetrationAxisLength = gjkResult.penetrationAxis.length();
      if (penetrationAxisLength > 0.0) {
        gjkResult.pointA.addScaled(gjkResult.penetrationAxis, -(settings.maxSeparation / penetrationAxisLength));
      }

      // convert to world space
      gjkResult.pointA.transformByMat4(isometryA.matrix);
      gjkResult.pointB.transformByMat4(isometryA.matrix);
      isometryA.matrix.multiply3x3(penetrationAxisWorld, gjkResult.penetrationAxis);

      // create collision result
      result.subShapeIdA = subShapeIdA;
      result.subShapeIdB = subShapeIdB;
      result.hasContact = true;
      result.penetration = penetrationDepth;
      result.contactPointA.copy(gjkResult.pointA);
      result.contactPointB.copy(gjkResult.pointB);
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
      // possible deep penetration, use IMP to check

      // get support functions that include convex radii
      const objectAIncludingConvexRadius = shapeA.computeSupportShape(SupportMode.IncludeConvexRadius, 1);
      const objectBIncludingConvexRadius = shapeB.computeSupportShape(SupportMode.IncludeConvexRadius, 1);

      // get transformed convex objects
      transformedShapeA.object = objectAIncludingConvexRadius;
      transformedShapeB.object = objectBIncludingConvexRadius;

      // add max separation distance to convex object A
      convexObjectA.setData(settings.maxSeparation, transformedShapeA);

      findContactImp(
        impResult,
        convexObjectA,
        transformedShapeB,
        searchDirection,
        100,
        settings.collisionTolerance,
        false
      );

      switch (impResult.status) {
        // TODO: what's the difference between these three?
        case ImpStatus.DirectedPenetrationFailed:
        case ImpStatus.Failed:
        case ImpStatus.FailedNoIntersect: {
          // definitive no penetration
          result.hasContact = false;
          collector.addMiss();
          return;
        }

        // TODO: should iteration limit be considered a failure?
        case ImpStatus.IterationLimit:
        case ImpStatus.OK: {
          // check if penetration is bigger than early out fraction
          pointAB.subtractVectors(impResult.worldContactPointB, impResult.worldContactPointA);
          const penetrationDepth = pointAB.length() - settings.maxSeparation;
          if (-penetrationDepth >= collector.getEarlyOutFraction()) {
            result.hasContact = false;
            collector.addMiss();
            return;
          }

          // correct pointA for the added separation distance
          const penetrationAxisLength = impResult.penetration_direction.length();
          if (penetrationAxisLength > 0.0) {
            impResult.worldContactPointA.addScaled(
              impResult.penetration_direction,
              -(settings.maxSeparation / penetrationAxisLength)
            );
          }

          // convert to world space
          impResult.worldContactPointA.transformByMat4(isometryA.matrix);
          impResult.worldContactPointB.transformByMat4(isometryA.matrix);
          isometryA.matrix.multiply3x3(penetrationAxisWorld, impResult.penetration_direction);

          // create collision result
          result.subShapeIdA = subShapeIdA;
          result.subShapeIdB = subShapeIdB;
          result.hasContact = true;
          result.penetration = penetrationDepth;
          result.contactPointA.copy(impResult.worldContactPointA);
          result.contactPointB.copy(impResult.worldContactPointB);
          result.normalA.copy(penetrationAxisWorld);

          // TODO: gather faces

          // notify the collector
          collector.addHit(result);
          return;
        }

        default: {
          throw new Error(`Invalid status: ${impResult.status}`);
        }
      }
    }

    default: {
      throw new Error(`Invalid status: ${gjkResult.status}`);
    }
  }
}

const pointAB = /*@__PURE__*/ Vec3.create();
const penetrationAxisWorld = /*@__PURE__*/ Vec3.create();
