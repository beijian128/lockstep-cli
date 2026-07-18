import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { ConvexWithcomputeSupportShape, SupportMode } from "../../shape/Convex";
import { BackFaceMode } from "../collide/collide";
import { GjkCastShapeResult } from "../gjk/GjkModule";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector, CastResult, CastSettings } from "./cast";

const negatedOffset = /*@__PURE__*/ Vec3.create();
const offsetIsometryA = /*@__PURE__*/ Isometry.create();
const offsetIsometryB = /*@__PURE__*/ Isometry.create();
const inverseOffsetIsometryB = /*@__PURE__*/ Isometry.create();
const offsetIsometryAToB = /*@__PURE__*/ Isometry.create();
const displacementInB = /*@__PURE__*/ Vec3.create();

export function castConvexVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexWithcomputeSupportShape,
  inShapeB: ConvexWithcomputeSupportShape,
  isometryA: Isometry,
  isometryB: Isometry,
  inScaleA: number,
  inScaleB: number,
  displacement: Vec3,
  offset: Vec3,
  inSettings: CastSettings,
  preferredNormalBDirection?: Vec3,
  bodyA: Body | null = null,
  bodyB: Body | null = null
): void {
  // translate A and B by the offset, for example to move them both to origin
  negatedOffset.negateVector(offset);
  offsetIsometryA.matrix.postTranslatedMatrix(isometryA.matrix, negatedOffset);
  offsetIsometryB.matrix.postTranslatedMatrix(isometryB.matrix, negatedOffset);

  // get a transformA in the space of B
  inverseOffsetIsometryB.matrix.invertMatrix(offsetIsometryB.matrix);
  offsetIsometryAToB.matrix.multiplyMatrices(inverseOffsetIsometryB.matrix, offsetIsometryA.matrix);

  // get displacement in the space of B
  inverseOffsetIsometryB.matrix.multiply3x3(displacementInB, displacement);

  castConvexVsConvexLocal(
    penetrationDepthModule,
    ioCollector,
    inShapeA,
    inShapeB,
    offsetIsometryAToB,
    offsetIsometryB,
    inScaleA,
    inScaleB,
    displacementInB,
    inSettings,
    preferredNormalBDirection,
    bodyA,
    bodyB
  );
}

const contact_normal_world = /*@__PURE__*/ Vec3.create();
const epaResult = /*@__PURE__*/ GjkCastShapeResult.create();
const result = /*@__PURE__*/ CastResult.create();

// cast in B space, return in world space
export function castConvexVsConvexLocal(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexWithcomputeSupportShape,
  inShapeB: ConvexWithcomputeSupportShape,
  isometryAToB: Isometry,
  isometryB: Isometry,
  inScaleA: number,
  inScaleB: number,
  displacementInB: Vec3,
  inShapeCastSettings: CastSettings,
  preferredNormalBDirection?: Vec3,
  bodyA: Body | null = null,
  bodyB: Body | null = null,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
): void {
  // Only supported for convex shapes
  const cast_shape = inShapeA;

  const shape = inShapeB;

  const support_mode = inShapeCastSettings.useShrunkenShapeAndConvexRadius
    ? SupportMode.ExcludeConvexRadius
    : SupportMode.IncludeConvexRadius;

  // Create support function for shape to cast
  const cast_support = cast_shape.computeSupportShape(support_mode, inScaleA);

  // Create support function for target shape
  // SOURCE
  const target_support = shape.computeSupportShape(support_mode, inScaleB);
  const shapeB = target_support;
  // SOURCE
  // CHANGE
  // const target_support = shape.computeSupportShape(support_mode, inScale);
  // this.transformed_b.set(inCenterOfMassTransform2, target_support);
  // const shapeB = this.transformed_b;
  // CHANGE

  // debugger;

  // Do a raycast against the result
  epaResult.lambda = ioCollector.getEarlyOutFraction();
  penetrationDepthModule.castShape(
    epaResult,
    isometryAToB,
    displacementInB,
    inShapeCastSettings.collisionTolerance,
    inShapeCastSettings.penetrationTolerance,
    cast_support,
    shapeB,
    cast_support.getConvexRadius(),
    target_support.getConvexRadius(),
    inShapeCastSettings.returnDeepestPoint
  );

  const condition =
    epaResult.isHitFound === true &&
    (inShapeCastSettings.backFaceModeConvex === BackFaceMode.CollideWithBackFaces ||
      epaResult.separatingAxis.dot(displacementInB) > 0);
  // const condition = epaResult.isHitFound === true;
  if (condition) {
    // SOURCE
    // Convert to world space
    epaResult.pointA.transformByMat4(isometryB.matrix);
    epaResult.pointB.transformByMat4(isometryB.matrix);
    isometryB.matrix.multiply3x3(contact_normal_world, epaResult.separatingAxis);
    // SOURCE
    // CHANGE
    //
    // CHANGE

    // @ts-ignore
    result.bodyA = bodyA;
    // @ts-ignore
    result.bodyB = bodyB;
    result.subShapeIdA = subShapeIdA;
    result.subShapeIdB = subShapeIdB;
    result.fraction = epaResult.lambda;
    result.isBackFaceHit = false;
    result.contactPointA.copy(epaResult.pointA);
    result.contactPointB.copy(epaResult.pointB);
    // result.bodyId2 = ioCollector.bodyId2;

    // SOURCE
    result.normalA.copy(contact_normal_world);
    result.normalB.negateVector(contact_normal_world);
    // SOURCE
    // CHANGE
    // result.penetrationAxis.copy(epaResult.separatingAxis);
    // CHANGE

    result.penetration = epaResult.pointA.distance(epaResult.pointB);

    // Early out if this hit is deeper than the collector's early out value
    if (epaResult.lambda === 0 && -result.penetration >= ioCollector.getEarlyOutFraction()) {
      ioCollector.addMiss();
      return;
    }

    // // TODO: Gather faces
    // if (inShapeCastSettings.mCollectFacesMode == ECollectFacesMode::CollectFaces)
    // {
    //   // Get supporting face of shape 1
    //   Mat44 transform_1_to_2 = inShapeCast.mCenterOfMassStart;
    //   transform_1_to_2.SetTranslation(transform_1_to_2.GetTranslation() + fraction * inShapeCast.mDirection);
    //   cast_shape->computeSupportingFace(SubShapeID(), transform_1_to_2.Multiply3x3Transposed(-contact_normal), inShapeCast.mScale, inCenterOfMassTransform2 * transform_1_to_2, result.mShape1Face);

    //   // Get supporting face of shape 2
    //   shape->computeSupportingFace(SubShapeID(), contact_normal, inScale, inCenterOfMassTransform2, result.mShape2Face);
    // }

    // adjust normal if preferred normal B direction is provided
    // if (preferredNormalBDirection !== undefined) {
    //   // compare normalB to preferredNormalBDirection component-wise
    //   const difference = Vec3.global(this.world, "CastModule.castConvexVsConvexLocal.difference");
    //   vec3.sub(difference, result.normalB, preferredNormalBDirection);
    //   if (difference.isNearZero() === false) {
    //     result.normalB.copy(preferredNormalBDirection);
    //     vec3.negate(result.normalA, preferredNormalBDirection);
    //   }
    // }

    // // exit if hit is shallower than the collector's current hit
    // if (result.fraction >= ioCollector.getEarlyOutFraction()) {
    //   ioCollector.addMiss();
    //   return;
    // }

    // // flip normals
    // vec3.negate(result.normalA, result.normalA);
    // vec3.negate(result.normalB, result.normalB);

    // always align the normals with the preferred normal direction
    if (preferredNormalBDirection !== undefined) {
      result.normalB.copy(preferredNormalBDirection);
      result.normalA.negateVector(preferredNormalBDirection);
    }

    ioCollector.earlyOutFraction = result.fraction;

    ioCollector.addHit(result);
  } else {
    ioCollector.addMiss();
  }
}
