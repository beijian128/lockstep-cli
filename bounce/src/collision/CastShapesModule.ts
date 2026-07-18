import { Isometry } from "../math/Isometry";
import { Shape, ShapeType } from "../shape/Shape";
import { Vec3 } from "../math/Vec3";
import { castConvexVsConvex } from "./cast/castConvexVsConvex";
import { PenetrationDepthModule } from "./gjk/PenetrationDepthModule";
import { castCompoundVsConvex } from "./cast/castCompoundVsConvex";
import { castConvexVsCompound } from "./cast/castConvexVsCompound";
import { CastCollector, CastSettings } from "./cast/cast";
import { Body } from "../physics/Body";
import { castConvexVsHeightMap } from "./cast/castConvexVsHeightMap";
import { castConvexVsTriangleMesh } from "./cast/castConvexVsTriangleMesh";
import { Ray } from "../shape/Ray";
import { castRayVsConvex } from "./cast/castRayVsConvex";
import { castRayVsCompound } from "./cast/castRayVsCompound";
import { castRayVsTriangleMesh } from "./cast/castRayVsTriangleMesh";
import { castRayVsHeightMap } from "./cast/castRayVsHeightMap";

type CastFunction = typeof castConvexVsConvex | typeof castCompoundVsConvex | typeof castConvexVsCompound | typeof castConvexVsHeightMap | typeof castConvexVsTriangleMesh;
type RayCastFunction = typeof castRayVsConvex | typeof castRayVsCompound | typeof castRayVsHeightMap | typeof castRayVsTriangleMesh;

const castShapesFns: CastFunction[][] = [];

// order must match the ShapeType enum, which is alphabetical
castShapesFns[ShapeType.box] = [];
castShapesFns[ShapeType.capsule] = [];
castShapesFns[ShapeType.compoundShape] = [];
castShapesFns[ShapeType.convexHull] = [];
castShapesFns[ShapeType.cylinder] = [];
// heightmap not implemented, i.e. you can't cast a heightmap against another shape
castShapesFns[ShapeType.heightMap] = [];
castShapesFns[ShapeType.sphere] = [];
// triangleMesh not implemented, i.e. you can't cast a triangle mesh against another shape
castShapesFns[ShapeType.triangleMesh] = [];

castShapesFns[ShapeType.box][ShapeType.box] = castConvexVsConvex;
castShapesFns[ShapeType.box][ShapeType.capsule] = castConvexVsConvex;
castShapesFns[ShapeType.box][ShapeType.compoundShape] = castConvexVsCompound;
castShapesFns[ShapeType.box][ShapeType.convexHull] = castConvexVsConvex;
castShapesFns[ShapeType.box][ShapeType.cylinder] = castConvexVsConvex;
castShapesFns[ShapeType.box][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.box][ShapeType.sphere] = castConvexVsConvex;
castShapesFns[ShapeType.box][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

castShapesFns[ShapeType.capsule][ShapeType.box] = castConvexVsConvex;
castShapesFns[ShapeType.capsule][ShapeType.capsule] = castConvexVsConvex;
castShapesFns[ShapeType.capsule][ShapeType.compoundShape] = castConvexVsCompound;
castShapesFns[ShapeType.capsule][ShapeType.convexHull] = castConvexVsConvex;
castShapesFns[ShapeType.capsule][ShapeType.cylinder] = castConvexVsConvex;
castShapesFns[ShapeType.capsule][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.capsule][ShapeType.sphere] = castConvexVsConvex;
castShapesFns[ShapeType.capsule][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

castShapesFns[ShapeType.compoundShape][ShapeType.box] = castCompoundVsConvex;
castShapesFns[ShapeType.compoundShape][ShapeType.capsule] = castCompoundVsConvex;
// castShapesFns[ShapeType.compoundShape][ShapeType.compoundShape] = N/A;
castShapesFns[ShapeType.compoundShape][ShapeType.convexHull] = castCompoundVsConvex;
castShapesFns[ShapeType.compoundShape][ShapeType.cylinder] = castCompoundVsConvex;
castShapesFns[ShapeType.compoundShape][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.compoundShape][ShapeType.sphere] = castCompoundVsConvex;
castShapesFns[ShapeType.compoundShape][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

castShapesFns[ShapeType.convexHull][ShapeType.box] = castConvexVsConvex;
castShapesFns[ShapeType.convexHull][ShapeType.capsule] = castConvexVsConvex;
castShapesFns[ShapeType.convexHull][ShapeType.compoundShape] = castConvexVsCompound;
castShapesFns[ShapeType.convexHull][ShapeType.convexHull] = castConvexVsConvex;
castShapesFns[ShapeType.convexHull][ShapeType.cylinder] = castConvexVsConvex;
castShapesFns[ShapeType.convexHull][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.convexHull][ShapeType.sphere] = castConvexVsConvex;
castShapesFns[ShapeType.convexHull][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

castShapesFns[ShapeType.cylinder][ShapeType.box] = castConvexVsConvex;
castShapesFns[ShapeType.cylinder][ShapeType.capsule] = castConvexVsConvex;
castShapesFns[ShapeType.cylinder][ShapeType.compoundShape] = castConvexVsCompound;
castShapesFns[ShapeType.cylinder][ShapeType.convexHull] = castConvexVsConvex;
castShapesFns[ShapeType.cylinder][ShapeType.cylinder] = castConvexVsConvex;
castShapesFns[ShapeType.cylinder][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.cylinder][ShapeType.sphere] = castConvexVsConvex;
castShapesFns[ShapeType.cylinder][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

castShapesFns[ShapeType.sphere][ShapeType.box] = castConvexVsConvex;
castShapesFns[ShapeType.sphere][ShapeType.capsule] = castConvexVsConvex;
castShapesFns[ShapeType.sphere][ShapeType.compoundShape] = castConvexVsCompound;
castShapesFns[ShapeType.sphere][ShapeType.convexHull] = castConvexVsConvex;
castShapesFns[ShapeType.sphere][ShapeType.cylinder] = castConvexVsConvex;
castShapesFns[ShapeType.sphere][ShapeType.heightMap] = castConvexVsHeightMap;
castShapesFns[ShapeType.sphere][ShapeType.sphere] = castConvexVsConvex;
castShapesFns[ShapeType.sphere][ShapeType.triangleMesh] = castConvexVsTriangleMesh;

const raycastFns: RayCastFunction[] = [];
// order must match the ShapeType enum, which is alphabetical
raycastFns[ShapeType.box] = castRayVsConvex;
raycastFns[ShapeType.capsule] = castRayVsConvex;
raycastFns[ShapeType.compoundShape] = castRayVsCompound; // castRayVsCompound,
raycastFns[ShapeType.convexHull] = castRayVsConvex;
raycastFns[ShapeType.cylinder] = castRayVsConvex;
raycastFns[ShapeType.heightMap] = castRayVsHeightMap; // castRayVsHeightMap,
raycastFns[ShapeType.sphere] = castRayVsConvex;
raycastFns[ShapeType.triangleMesh] = castRayVsTriangleMesh; // castRayVsTriangleMesh,

export class CastShapesModule {
  penetrationDepthModule: PenetrationDepthModule;

  constructor(penetrationDepthModule: PenetrationDepthModule) {
    this.penetrationDepthModule = penetrationDepthModule;
  }

  castRay(
    collector: CastCollector,
    ray: Ray,
    shapeB: Shape,
    isometryB: Isometry,
    scaleB: number,
    offset: Vec3,
    bodyB: Body | null = null
  ) {
    const fn = raycastFns[shapeB.type];
    if (!fn) {
      return;
    }
    return fn(
      this.penetrationDepthModule,
      collector,
      ray,
      // @ts-ignore
      shapeB,
      isometryB,
      scaleB,
      offset,
      bodyB,
    );
  }

  // casts two shapes that implement the ShapeWithType interface, using the query map
  // the shapes must be in local space
  // the isometries must transform the shapes into world space
  // the results are in world space
  castShapes(
    collector: CastCollector,
    shapeA: Shape,
    isometryA: Isometry,
    scaleA: number,
    shapeB: Shape,
    isometryB: Isometry,
    scaleB: number,
    displacement: Vec3,
    offset: Vec3,
    settings: CastSettings,
    bodyA: Body | null = null,
    bodyB: Body | null = null
  ): void {
    const castFunction = castShapesFns[shapeA.type][shapeB.type];
    if (!castFunction) {
      throw new Error(`no cast function found for shapes with type ${shapeA.type} and ${shapeB.type}`);
    }

    return castFunction(
      this.penetrationDepthModule,
      collector,
      // @ts-ignore
      shapeA,
      shapeB,
      isometryA,
      isometryB,
      scaleA,
      scaleB,
      displacement,
      offset,
      settings,
      undefined,
      bodyA,
      bodyB
    );
  }
}
