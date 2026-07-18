import { Isometry } from "../math/Isometry";
import { Shape, ShapeType } from "../shape/Shape";
import { PenetrationDepthModule } from "./gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionSettings } from "./collide/collide";
import { collideSphereVsSphere } from "./collide/collideSphereVsSphere";
import { collideConvexVsConvex } from "./collide/collideConvexVsConvex";
import { collideCompoundVsConvex } from "./collide/collideCompoundVsConvex";
import { collideConvexVsCompound } from "./collide/collideConvexVsCompound";
import { collideCompoundVsCompound } from "./collide/collideCompoundVsCompound";
import { collideConvexVsHeightMap } from "./collide/collideConvexVsHeightMap";
import { collideCompoundVsHeightMap } from "./collide/collideCompoundVsHeightMap";
import { collideHeightMapVsConvex } from "./collide/collideHeightMapVsConvex";
import { collideHeightMapVsCompound } from "./collide/collideHeightMapVsCompound";
import { collideConvexVsTriangleMesh } from "./collide/collideConvexVsTriangleMesh";
import { collideTriangleMeshVsConvex } from "./collide/collideTriangleMeshVsConvex";
import { collideTriangleMeshVsCompound } from "./collide/collideTriangleMeshVsCompound";
import { collideCompoundVsTriangleMesh } from "./collide/collideCompoundVsTriangleMesh";
import { Body } from "../physics/Body";

function noOp() {
  return;
}
type CollideFunction = typeof collideConvexVsConvex | typeof collideCompoundVsConvex | typeof collideConvexVsCompound | typeof collideCompoundVsCompound | typeof collideConvexVsHeightMap | typeof collideCompoundVsHeightMap | typeof collideHeightMapVsConvex | typeof collideHeightMapVsCompound | typeof collideConvexVsTriangleMesh | typeof collideTriangleMeshVsConvex | typeof collideTriangleMeshVsCompound | typeof collideCompoundVsTriangleMesh | typeof collideSphereVsSphere;

const collideShapesFns: CollideFunction[][] = [];
// order must match the ShapeType enum, which is alphabetical
collideShapesFns[ShapeType.box] = [];
collideShapesFns[ShapeType.capsule] = [];
collideShapesFns[ShapeType.compoundShape] = [];
collideShapesFns[ShapeType.convexHull] = [];
collideShapesFns[ShapeType.cylinder] = [];
collideShapesFns[ShapeType.heightMap] = [];
collideShapesFns[ShapeType.sphere] = [];
collideShapesFns[ShapeType.triangleMesh] = [];

collideShapesFns[ShapeType.box][ShapeType.box] = collideConvexVsConvex;
collideShapesFns[ShapeType.box][ShapeType.capsule] = collideConvexVsConvex;
collideShapesFns[ShapeType.box][ShapeType.compoundShape] = collideConvexVsCompound;
collideShapesFns[ShapeType.box][ShapeType.convexHull] = collideConvexVsConvex;
collideShapesFns[ShapeType.box][ShapeType.cylinder] = collideConvexVsConvex;
collideShapesFns[ShapeType.box][ShapeType.heightMap] = collideConvexVsHeightMap;
collideShapesFns[ShapeType.box][ShapeType.sphere] = collideConvexVsConvex;
collideShapesFns[ShapeType.box][ShapeType.triangleMesh] = collideConvexVsTriangleMesh;

collideShapesFns[ShapeType.capsule][ShapeType.box] = collideConvexVsConvex;
collideShapesFns[ShapeType.capsule][ShapeType.capsule] = collideConvexVsConvex;
collideShapesFns[ShapeType.capsule][ShapeType.compoundShape] = collideConvexVsCompound;
collideShapesFns[ShapeType.capsule][ShapeType.convexHull] = collideConvexVsConvex;
collideShapesFns[ShapeType.capsule][ShapeType.cylinder] = collideConvexVsConvex;
collideShapesFns[ShapeType.capsule][ShapeType.heightMap] = collideConvexVsHeightMap;
collideShapesFns[ShapeType.capsule][ShapeType.sphere] = collideConvexVsConvex;
collideShapesFns[ShapeType.capsule][ShapeType.triangleMesh] = collideConvexVsTriangleMesh;

collideShapesFns[ShapeType.compoundShape][ShapeType.box] = collideCompoundVsConvex;
collideShapesFns[ShapeType.compoundShape][ShapeType.capsule] = collideCompoundVsConvex;
collideShapesFns[ShapeType.compoundShape][ShapeType.compoundShape] = collideCompoundVsCompound;
collideShapesFns[ShapeType.compoundShape][ShapeType.convexHull] = collideCompoundVsConvex;
collideShapesFns[ShapeType.compoundShape][ShapeType.cylinder] = collideCompoundVsConvex;
collideShapesFns[ShapeType.compoundShape][ShapeType.heightMap] = collideCompoundVsHeightMap;
collideShapesFns[ShapeType.compoundShape][ShapeType.sphere] = collideCompoundVsConvex;
collideShapesFns[ShapeType.compoundShape][ShapeType.triangleMesh] = collideCompoundVsTriangleMesh;

collideShapesFns[ShapeType.convexHull][ShapeType.box] = collideConvexVsConvex;
collideShapesFns[ShapeType.convexHull][ShapeType.capsule] = collideConvexVsConvex;
collideShapesFns[ShapeType.convexHull][ShapeType.compoundShape] = collideConvexVsCompound;
collideShapesFns[ShapeType.convexHull][ShapeType.convexHull] = collideConvexVsConvex;
collideShapesFns[ShapeType.convexHull][ShapeType.cylinder] = collideConvexVsConvex;
collideShapesFns[ShapeType.convexHull][ShapeType.heightMap] = collideConvexVsHeightMap;
collideShapesFns[ShapeType.convexHull][ShapeType.sphere] = collideConvexVsConvex;
collideShapesFns[ShapeType.convexHull][ShapeType.triangleMesh] = collideConvexVsTriangleMesh;

collideShapesFns[ShapeType.cylinder][ShapeType.box] = collideConvexVsConvex;
collideShapesFns[ShapeType.cylinder][ShapeType.capsule] = collideConvexVsConvex;
collideShapesFns[ShapeType.cylinder][ShapeType.compoundShape] = collideConvexVsCompound;
collideShapesFns[ShapeType.cylinder][ShapeType.convexHull] = collideConvexVsConvex;
collideShapesFns[ShapeType.cylinder][ShapeType.cylinder] = collideConvexVsConvex;
collideShapesFns[ShapeType.cylinder][ShapeType.heightMap] = collideConvexVsHeightMap;
collideShapesFns[ShapeType.cylinder][ShapeType.sphere] = collideConvexVsConvex;
collideShapesFns[ShapeType.cylinder][ShapeType.triangleMesh] = collideConvexVsTriangleMesh;

collideShapesFns[ShapeType.heightMap][ShapeType.box] = collideHeightMapVsConvex;
collideShapesFns[ShapeType.heightMap][ShapeType.capsule] = collideHeightMapVsConvex;
collideShapesFns[ShapeType.heightMap][ShapeType.compoundShape] = collideHeightMapVsCompound;
collideShapesFns[ShapeType.heightMap][ShapeType.convexHull] = collideHeightMapVsConvex;
collideShapesFns[ShapeType.heightMap][ShapeType.cylinder] = collideHeightMapVsConvex;
collideShapesFns[ShapeType.heightMap][ShapeType.heightMap] = noOp;
collideShapesFns[ShapeType.heightMap][ShapeType.sphere] = collideHeightMapVsConvex;
collideShapesFns[ShapeType.heightMap][ShapeType.triangleMesh] = noOp;

collideShapesFns[ShapeType.sphere][ShapeType.box] = collideConvexVsConvex;
collideShapesFns[ShapeType.sphere][ShapeType.capsule] = collideConvexVsConvex;
collideShapesFns[ShapeType.sphere][ShapeType.compoundShape] = collideConvexVsCompound;
collideShapesFns[ShapeType.sphere][ShapeType.convexHull] = collideConvexVsConvex;
collideShapesFns[ShapeType.sphere][ShapeType.cylinder] = collideConvexVsConvex;
collideShapesFns[ShapeType.sphere][ShapeType.heightMap] = collideConvexVsHeightMap;
collideShapesFns[ShapeType.sphere][ShapeType.sphere] = collideSphereVsSphere;
collideShapesFns[ShapeType.sphere][ShapeType.triangleMesh] = collideConvexVsTriangleMesh;

collideShapesFns[ShapeType.triangleMesh][ShapeType.box] = collideTriangleMeshVsConvex;
collideShapesFns[ShapeType.triangleMesh][ShapeType.capsule] = collideTriangleMeshVsConvex;
collideShapesFns[ShapeType.triangleMesh][ShapeType.compoundShape] = collideTriangleMeshVsCompound;
collideShapesFns[ShapeType.triangleMesh][ShapeType.convexHull] = collideTriangleMeshVsConvex;
collideShapesFns[ShapeType.triangleMesh][ShapeType.cylinder] = collideTriangleMeshVsConvex;
collideShapesFns[ShapeType.triangleMesh][ShapeType.heightMap] = noOp;
collideShapesFns[ShapeType.triangleMesh][ShapeType.sphere] = collideTriangleMeshVsConvex;
collideShapesFns[ShapeType.triangleMesh][ShapeType.triangleMesh] = noOp;

export class CollideShapesModule {
  penetrationDepthModule: PenetrationDepthModule;

  constructor(penetrationDepthModule: PenetrationDepthModule) {
    this.penetrationDepthModule = penetrationDepthModule;
  }
  // collides two shapes that implement the ShapeWithType interface, using the query map
  // the shapes must be in local space
  // the isometries must transform the shapes into world space
  // the results are in world space
  collideShapes(
    collector: CollisionCollector,
    shapeA: Shape,
    isometryA: Isometry,
    shapeB: Shape,
    isometryB: Isometry,
    settings: CollisionSettings,
    bodyA: Body | null,
    bodyB: Body | null,
    subShapeIdA: number = 0,
    subShapeIdB: number = 0
  ): void {
    const collisionFunction = collideShapesFns[shapeA.type][shapeB.type];
    if (!collisionFunction) {
      throw new Error(`no collision function found for shapes with type ${shapeA.type} and ${shapeB.type}`);
    }

    return collisionFunction(
      this.penetrationDepthModule,
      collector,
      // @ts-ignore
      shapeA,
      shapeB,
      isometryA,
      isometryB,
      settings,
      bodyA,
      bodyB,
      undefined,
      subShapeIdA,
      subShapeIdB
    );
  }
}
