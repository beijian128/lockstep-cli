// import { Isometry } from "../../math/isometry";
// import { Vec3 } from "../../math/vec3";
// import { CompoundShape } from "../../shape/CompoundShape";
// import { ConvexWithcomputeSupportShape } from "../../shape/Convex";
// import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
// import { CastCollector, CastSettings } from "./cast";
// import { castConvexVsConvex } from "./castConvexVsConvex";

// const negatedOffset = /*@__PURE__*/ Vec3.create();
// const offsetIsometryA = /*@__PURE__*/ Isometry.create();
// const offsetIsometryB = /*@__PURE__*/ Isometry.create();
// const inverseOffsetIsometryB = /*@__PURE__*/ Isometry.create();
// const offsetIsometryAToB = /*@__PURE__*/ Isometry.create();
// const displacementInB = /*@__PURE__*/ Vec3.create();

// export function castCompoundVsCompound(
//   penetrationDepthModule: PenetrationDepthModule,
//   ioCollector: CastCollector,
//   inShapeA: CompoundShape,
//   inShapeB: CompoundShape,
//   isometryA: Isometry,
//   isometryB: Isometry,
//   inScaleA: number,
//   inScaleB: number,
//   displacement: Vec3,
//   offset: Vec3,
//   inSettings: CastSettings,
//   preferredNormalBDirection?: Vec3,
//   bodyIdA: number = 0,
//   bodyIdB: number = 0
// ): void {
//   // translate A and B by the offset, for example to move them both to origin
//   negatedOffset.negateVector(offset);
//   offsetIsometryA.matrix.postTranslatedMatrix(isometryA.matrix, negatedOffset);
//   offsetIsometryB.matrix.postTranslatedMatrix(isometryB.matrix, negatedOffset);

//   // get a transformA in the space of B
//   inverseOffsetIsometryB.matrix.invertMat4(offsetIsometryB.matrix);
//   offsetIsometryAToB.matrix.multiplyMatrices(inverseOffsetIsometryB.matrix, offsetIsometryA.matrix);

//   // get displacement in the space of B
//   inverseOffsetIsometryB.matrix.multiply3x3(displacementInB, displacement);

//   castConvexVsConvex(
//     penetrationDepthModule,
//     ioCollector,
//     inShapeA,
//     inShapeB,
//     offsetIsometryAToB,
//     offsetIsometryB,
//     inScaleA,
//     inScaleB,
//     displacementInB,
//     inSettings,
//     preferredNormalBDirection,
//     bodyIdA,
//     bodyIdB
//   );
// }
