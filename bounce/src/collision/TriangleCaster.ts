import { Isometry } from "../math/Isometry";
import { Mat3 } from "../math/Mat3";
import { NumberValue } from "../math/NumberValue";
import { Vec3 } from "../math/Vec3";
import { Body } from "../physics/Body";
import { SupportMode } from "../shape/Convex";
import { ConvexShape } from "../shape/Shape";
import { Triangle } from "../shape/Triangle";
import { fixNormal } from "./activeEdge";
import { CastCollector, CastResult, CastSettings } from "./cast/cast";
import { ActiveEdgeMode, BackFaceMode } from "./collide/collide";
import { GjkCastShapeResult, GjkModule } from "./gjk/GjkModule";
import { PenetrationDepthModule } from "./gjk/PenetrationDepthModule";

const triangleNormal = /*@__PURE__*/ Vec3.create();
const negatedTriangleNormal = /*@__PURE__*/ Vec3.create();
const pointA = /*@__PURE__*/ Vec3.create();
const pointB = /*@__PURE__*/ Vec3.create();
const penetrationAxis = /*@__PURE__*/ Vec3.create();
const lambda = /*@__PURE__*/ NumberValue.create();
const castResult = /*@__PURE__*/ GjkCastShapeResult.create();
const activeEdgeMovementDirectionLocal = /*@__PURE__*/ Vec3.create();
const contactNormal = /*@__PURE__*/ Vec3.create();
const result = /*@__PURE__*/ CastResult.create();
const rotationMatrixB = /*@__PURE__*/ Mat3.create();
const penetrationDepthModule = /*@__PURE__*/ new PenetrationDepthModule(new GjkModule());
const activeEdgeMovementDirection = /*@__PURE__*/ Vec3.create();

export class TriangleCaster {
  declare penetrationDepthModule: PenetrationDepthModule;

  declare settings: CastSettings;
  declare collector: CastCollector;
  declare shapeA: ConvexShape;
  bodyA: Body | null = null;
  bodyB: Body | null = null;
  shapeB: Triangle;
  negatedOffset: Vec3;
  offsetIsometryA: Isometry;
  offsetIsometryB: Isometry;
  inverseOffsetIsometryB: Isometry;
  offsetIsometryAToB: Isometry;
  displacementInB: Vec3;
  rotateBToWorld: Mat3;
  rotateWorldToB: Mat3;

  constructor() {
    this.shapeB = Triangle.create() as Triangle;
    this.negatedOffset = Vec3.create() as Vec3;
    this.offsetIsometryA = Isometry.create() as Isometry;
    this.offsetIsometryB = Isometry.create() as Isometry;
    this.inverseOffsetIsometryB = Isometry.create() as Isometry;
    this.offsetIsometryAToB = Isometry.create() as Isometry;
    this.displacementInB = Vec3.create() as Vec3;
    this.rotateBToWorld = Mat3.create() as Mat3;
    this.rotateWorldToB = Mat3.create() as Mat3;
  }

  initialize(
    settings: CastSettings,
    collector: CastCollector,
    shapeA: ConvexShape,
    isometryA: Isometry,
    isometryB: Isometry,
    displacement: Vec3,
    offset: Vec3,
    bodyA: Body | null = null,
    bodyB: Body | null = null
  ): void {
    // so far, everything is in world space (as in, the shapes are in local space, and the isometries transform from their local space to world space, respectively)
    // but we want to cast in B space, so convert everything to B space in the same style as CastModule.castConvexVsConvexWorld
    this.settings = settings;
    this.collector = collector;
    this.shapeA = shapeA;
    this.bodyA = bodyA;
    this.bodyB = bodyB;

    const negatedOffset = this.negatedOffset;
    const offsetIsometryA = this.offsetIsometryA;
    const offsetIsometryB = this.offsetIsometryB;
    const inverseOffsetIsometryB = this.inverseOffsetIsometryB;
    const offsetIsometryAToB = this.offsetIsometryAToB;
    const displacementInB = this.displacementInB;

    // translate A and B by the offset, for example to move them both to origin
    negatedOffset.negateVector(offset);
    offsetIsometryA.matrix.postTranslatedMatrix(isometryA.matrix, negatedOffset);
    offsetIsometryB.matrix.postTranslatedMatrix(isometryB.matrix, negatedOffset);

    // get a transformA in the space of B
    inverseOffsetIsometryB.matrix.invertMatrix(offsetIsometryB.matrix);
    offsetIsometryAToB.matrix.multiplyMatrices(inverseOffsetIsometryB.matrix, offsetIsometryA.matrix);

    // get the rotation matrix of B
    this.rotateBToWorld.fromMat4(isometryB.matrix);

    // get the rotation matrix of world to B
    this.rotateWorldToB.invertMat3(this.rotateBToWorld);

    // get displacement in the space of B
    inverseOffsetIsometryB.matrix.multiply3x3(displacementInB, displacement);
  }

  cast(triangle: Triangle, activeEdges: number, triangleId: number, bodyA: Body | null, bodyB: Body | null): void {
    // cast in B space, return in world space
    const ioCollector = this.collector;
    const inShapeA = this.shapeA;
    const inShapeB = this.shapeB;
    const isometryAToB = this.offsetIsometryAToB;
    const isometryB = this.offsetIsometryB;
    const inScaleA = 1;
    const inScaleB = 1;
    const displacementInB = this.displacementInB;
    const inShapeCastSettings = this.settings;
    const rotateBToWorld = this.rotateBToWorld;
    const rotateWorldToB = this.rotateWorldToB;

    // get shape B in B space
    inShapeB.copy(triangle);

    // TODO: scale the shapes

    // get the triangle normal in B space

    inShapeB.computeNormal(triangleNormal);
    negatedTriangleNormal.negateVector(triangleNormal);

    // TODO: handle backface mode
    const back_facing = triangleNormal.dot(displacementInB) > 0;
    if (inShapeCastSettings.backFaceModeTriangles === BackFaceMode.IgnoreBackFaces && back_facing) {
      ioCollector.addMiss();
      return;
    }

    // TODO: handle bounds casting

    // get the support shapes
    const supportMode = inShapeCastSettings.useShrunkenShapeAndConvexRadius
      ? SupportMode.ExcludeConvexRadius
      : SupportMode.IncludeConvexRadius;
    const supportA = inShapeA.computeSupportShape(supportMode, inScaleA);
    const supportB = inShapeB.computeSupportShape(supportMode, inScaleB);

    // get the convex radii
    const convexRadiusA = supportA.getConvexRadius();
    const convexRadiusB = supportB.getConvexRadius();

    // init pass-through results

    // init the gjk cast shape result

    castResult.lambda = ioCollector.getEarlyOutFraction();
    penetrationDepthModule.castShape(
      castResult,
      isometryAToB,
      displacementInB,
      inShapeCastSettings.collisionTolerance,
      inShapeCastSettings.penetrationTolerance,
      supportA,
      supportB,
      convexRadiusA,
      convexRadiusB,
      inShapeCastSettings.returnDeepestPoint
    );

    // exit if no hit found
    if (castResult.isHitFound === false) {
      this.collector.addMiss();
      return;
    }

    // update pass-through results
    pointA.copy(castResult.pointA);
    pointB.copy(castResult.pointB);
    penetrationAxis.copy(castResult.separatingAxis);
    // vec3.normalize(penetrationAxis, castResult.separatingAxis);
    lambda.value = castResult.lambda;

    // check active edge mode
    if (inShapeCastSettings.activeEdgeMode === ActiveEdgeMode.CollideOnlyWithActive && activeEdges !== 0b111) {
      // debugger;
      // convert the active edge velocity hint to local space

      activeEdgeMovementDirection.x = inShapeCastSettings.activeEdgeMovementDirectionX;
      activeEdgeMovementDirection.y = inShapeCastSettings.activeEdgeMovementDirectionY;
      activeEdgeMovementDirection.z = inShapeCastSettings.activeEdgeMovementDirectionZ;

      activeEdgeMovementDirectionLocal.transformVectorFromMat3(activeEdgeMovementDirection, rotateWorldToB);

      // update the contact normal to account for active edges
      // note that we flip the triangle normal as the penetration axis is pointing towards the triangle instead of away

      fixNormal(
        contactNormal,
        inShapeB.a,
        inShapeB.b,
        inShapeB.c,
        back_facing ? triangleNormal : negatedTriangleNormal,
        activeEdges,
        pointB,
        penetrationAxis,
        activeEdgeMovementDirectionLocal
      );

      // update the penetration axis
      penetrationAxis.copy(contactNormal);
      // vec3.negate(penetrationAxis, contactNormal);
    }

    // convert to world space
    pointA.transformVectorFromMat4(pointA, isometryB.matrix);
    pointB.transformVectorFromMat4(pointB, isometryB.matrix);
    penetrationAxis.transformVectorFromMat3(penetrationAxis, rotateBToWorld);

    // create the result

    result.bodyA = bodyA;
    result.bodyB = bodyB;
    result.subShapeIdA = 0;
    result.subShapeIdB = triangleId;
    result.fraction = lambda.value;
    result.isBackFaceHit = false;
    result.contactPointA.copy(pointA);
    result.contactPointB.copy(pointB);
    result.normalA.copy(penetrationAxis);
    result.normalB.negateVector(penetrationAxis);
    result.penetration = pointA.distance(pointB);

    // early out if this hit is deeper than the collector's early out value
    if (result.fraction === 0 && -result.penetration >= ioCollector.getEarlyOutFraction()) {
      ioCollector.addMiss(); // TODO: should we classify as a miss?
      return;
    }

    // set surface normals on result
    result.surfaceNormalA.zero();

    // surface normal B should be the triangle's normal in world space

    rotationMatrixB.fromMat4(isometryB.matrix);
    result.surfaceNormalB.transformVectorFromMat3(triangleNormal, rotationMatrixB);

    // TODO: handle faces

    // add the result to the collector
    // ioCollector.earlyOutFraction = result.fraction;
    ioCollector.addHit(result);
  }
}
