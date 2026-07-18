import { BasicTransform, ConvexShape } from "../..";
import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { CompoundShape } from "../../shape/CompoundShape";
import { ConvexWithcomputeSupportShape } from "../../shape/Convex";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector, CastSettings } from "./cast";
import { castConvexVsConvexLocal } from "./castConvexVsConvex";

const negatedOffset = /*@__PURE__*/ Vec3.create();
const offsetIsometryA = /*@__PURE__*/ Isometry.create();
const offsetIsometryB = /*@__PURE__*/ Isometry.create();
const inverseOffsetIsometryB = /*@__PURE__*/ Isometry.create();
const offsetIsometryAToB = /*@__PURE__*/ Isometry.create();
const displacementInB = /*@__PURE__*/ Vec3.create();

export function castConvexVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexWithcomputeSupportShape,
  inShapeB: CompoundShape,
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
) {
  // translate A and B by the offset, for example to move them both to origin
  negatedOffset.negateVector(offset);
  offsetIsometryA.matrix.postTranslatedMatrix(isometryA.matrix, negatedOffset);
  offsetIsometryB.matrix.postTranslatedMatrix(isometryB.matrix, negatedOffset);

  // get a transformA in the space of B
  inverseOffsetIsometryB.matrix.invertMatrix(offsetIsometryB.matrix);
  offsetIsometryAToB.matrix.multiplyMatrices(inverseOffsetIsometryB.matrix, offsetIsometryA.matrix);

  // get displacement in the space of B
  inverseOffsetIsometryB.matrix.multiply3x3(displacementInB, displacement);

  castConvexVsCompoundLocal(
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

const transformSubShapeToB = /*@__PURE__*/ Isometry.create();
const transformBToSubShape = /*@__PURE__*/ Isometry.create();
const transformAToSubShape = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();
const displacementInSubShape = /*@__PURE__*/ Vec3.create();

export function castConvexVsCompoundLocal(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: ConvexWithcomputeSupportShape,
  inShapeB: CompoundShape,
  isometryAToB: Isometry,
  isometryB: Isometry,
  inScaleA: number,
  inScaleB: number,
  displacementInB: Vec3,
  inShapeCastSettings: CastSettings,
  preferredNormalBDirection?: Vec3,
  bodyA: Body | null = null,
  bodyB: Body | null = null
): void {
  let index = 0;
  for (const shapeObj of inShapeB.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToB.fromRotationAndTranslation(rotation, translation);
    transformBToSubShape.fromInverseRotationAndTranslation(rotation, translation);
    transformAToSubShape.matrix.multiplyMatrices(transformBToSubShape.matrix, isometryAToB.matrix);

    // set the displacement
    transformBToSubShape.matrix.multiply3x3(displacementInSubShape, displacementInB);

    // subshape to world transform to transform results back to world space
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryB.matrix, transformSubShapeToB.matrix);

    // cast the shapes
    castConvexVsConvexLocal(
      penetrationDepthModule,
      ioCollector,
      inShapeA,
      shape,
      transformAToSubShape,
      transformSubShapeToWorld,
      inScaleA,
      inScaleB,
      displacementInSubShape,
      inShapeCastSettings,
      preferredNormalBDirection,
      bodyA,
      bodyB,
      0,
      index
    );

    index++;
  }
}
