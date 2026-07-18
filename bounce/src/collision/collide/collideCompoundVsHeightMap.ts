import { Isometry } from "../../math/Isometry";
import { Vec3 } from "../../math/Vec3";
import { Aabb } from "../../shape/Aabb";
import { CompoundShape } from "../../shape/CompoundShape";
import { HeightMap } from "../../shape/HeightMap";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { BackFaceMode, CollisionCollector, CollisionSettings } from "./collide";
import { HeightMapCollider } from "../HeightMapCollider";
import { Body } from "../../physics/Body";
import { BasicTransform, ConvexShape } from "../..";

const isometryWorldToB = /*@__PURE__*/ Isometry.create();
const isometryAToB = /*@__PURE__*/ Isometry.create();
const shapeABoundsInBSpace = /*@__PURE__*/ Aabb.create();

const transformSubShapeToA = /*@__PURE__*/ Isometry.create();
const transformSubShapeToWorld = /*@__PURE__*/ Isometry.create();

const heightMapCollider = /*@__PURE__*/ new HeightMapCollider();

export function collideCompoundVsHeightMap(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: CompoundShape,
  shapeB: HeightMap,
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
  for (const shapeObj of shapeA.shapes) {
    const shape = shapeObj.shape as ConvexShape;
    const transform = shapeObj.transform as BasicTransform;
    const translation = transform.position;
    const rotation = transform.rotation;

    // set the isometries
    transformSubShapeToA.fromRotationAndTranslation(rotation, translation);
    transformSubShapeToWorld.matrix.multiplyMatrices(isometryA.matrix, transformSubShapeToA.matrix);

    heightMapCollider.triangleCollider.initialize(
      penetrationDepthModule,
      shape,
      transformSubShapeToWorld,
      isometryB,
      settings,
      collector,
      index,
      bodyA,
      bodyB
    );

    isometryWorldToB.matrix.invertMatrix(isometryB.matrix);

    isometryAToB.matrix.multiplyMatrices(transformSubShapeToWorld.matrix, isometryWorldToB.matrix);

    shapeABoundsInBSpace.copy(shape.computedAabb);
    shapeABoundsInBSpace.transform(isometryAToB);
    shapeABoundsInBSpace.expand(settings.maxSeparation);
    heightMapCollider.initialize(shapeABoundsInBSpace, bodyA, bodyB);
    shapeB.walkHeightMap(heightMapCollider);

    index++;
  }
}
