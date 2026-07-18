import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Aabb } from "../../shape/Aabb";
import { CompoundShape } from "../../shape/CompoundShape";
import { HeightMap } from "../../shape/HeightMap";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { BackFaceMode, CollisionCollector, CollisionSettings } from "./collide";
import { HeightMapCollider } from "../HeightMapCollider";
import { Body } from "../../physics/Body";
import { ConvexShape } from "../../shape/Shape";

const isometryWorldToA = /*@__PURE__*/ Isometry.create();
const isometryBToA = /*@__PURE__*/ Isometry.create();
const shapeBBoundsInASpace = /*@__PURE__*/ Aabb.create();

const transformSubShapeToB = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();

const heightMapCollider = /*@__PURE__*/ new HeightMapCollider();

export function collideHeightMapVsCompound(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: HeightMap,
  shapeB: CompoundShape,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
) {
  // TODO: don't hardcode this option
  settings.backFaceMode = BackFaceMode.CollideWithBackFaces;

  let index = 0;
  for (const { shape, transform } of shapeB.shapes) {
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToB.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryB.matrix, transformSubShapeToB.matrix);

    heightMapCollider.triangleCollider.initialize(
      penetrationDepthModule,
      shape as ConvexShape,
      transformSubShapeToWorld,
      isometryA,
      settings,
      collector,
      index
    );

    isometryWorldToA.matrix.invertMatrix(isometryA.matrix);

    isometryBToA.matrix.multiplyMatrices(transformSubShapeToWorld.matrix, isometryWorldToA.matrix);

    shapeBBoundsInASpace.copy((shape as ConvexShape).computedAabb);
    shapeBBoundsInASpace.transform(isometryBToA);
    shapeBBoundsInASpace.expand(settings.maxSeparation);
    heightMapCollider.initialize(shapeBBoundsInASpace, bodyB, bodyA);
    shapeA.walkHeightMap(heightMapCollider);

    index++;
  }
}
