import { BasicTransform, ConvexShape } from "../..";
import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { CompoundShape } from "../../shape/CompoundShape";
import { Ray } from "../../shape/Ray";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CastCollector } from "./cast";
import { castRayVsConvex } from "./castRayVsConvex";

export function castRayVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  ioCollector: CastCollector,
  inRay: Ray,
  inShape: CompoundShape,
  isometry: Isometry,
  inScale: number,
  offset: Vec3,
  body: Body,
) {
  for (const shapeObj of inShape.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;

    transformSubShapeBToB.fromRotationAndTranslation(transform.rotation, transform.position);
    transformSubShapeBToWorld.matrix.multiplyMatrices(isometry.matrix, transformSubShapeBToB.matrix);
    castRayVsConvex(
      penetrationDepthModule,
      ioCollector,
      inRay,
      shape,
      transformSubShapeBToWorld,
      inScale,
      offset,
      body,
    );
  }
}

const transformSubShapeBToB = /*@__PURE__*/ Isometry.create();
const transformSubShapeBToWorld = /*@__PURE__*/ Isometry.create();
