import { BasicTransform } from "../../math/BasicTransform";
import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { CompoundShape } from "../../shape/CompoundShape";
import { ConvexWithcomputeSupportShape } from "../../shape/Convex";
import { ConvexShape } from "../../shape/Shape";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector, CastSettings } from "./cast";
import { castConvexVsConvexLocal } from "./castConvexVsConvex";

const negatedOffset = /*@__PURE__*/ Vec3.create();
const offsetIsometryA = /*@__PURE__*/ Isometry.create();
const offsetIsometryB = /*@__PURE__*/ Isometry.create();
const inverseOffsetIsometryB = /*@__PURE__*/ Isometry.create();
const offsetIsometryAToB = /*@__PURE__*/ Isometry.create();
const displacementInB = /*@__PURE__*/ Vec3.create();

export function castCompoundVsConvex(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: CompoundShape,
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

  castCompoundVsConvexLocal(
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

const transformSubShapeToA = /*@__PURE__*/ Isometry.create();
const transformSubShapeToB = /*@__PURE__*/ Isometry.create();

export function castCompoundVsConvexLocal(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inShapeA: CompoundShape,
  inShapeB: ConvexWithcomputeSupportShape,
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
  // debugger;
  // for (let i = 0; i < inShapeA.shapeIds.itemMaxCount; i++) {
  let index = 0;
  for (const shapeObj of inShapeA.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToA.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToB.matrix.multiplyMatrices(isometryAToB.matrix, transformSubShapeToA.matrix);

    // cast the shapes
    castConvexVsConvexLocal(
      penetrationDepthModule,
      ioCollector,
      shape,
      inShapeB,
      transformSubShapeToB,
      isometryB,
      inScaleA,
      inScaleB,
      displacementInB,
      inShapeCastSettings,
      preferredNormalBDirection,
      bodyA,
      bodyB,
      index,
      0
    );

    index++;
  }
}
