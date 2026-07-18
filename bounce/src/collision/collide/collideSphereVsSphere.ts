import { Isometry } from "../../math/Isometry";
import { squared } from "../../math/scalarHelpers";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../../physics/Body";
import { Sphere } from "../../shape/Sphere";
import { PenetrationDepthModule } from "../gjk/PenetrationDepthModule";
import { CollisionCollector, CollisionResult, CollisionSettings } from "./collide";

const result = CollisionResult.create({
  faceA: {
    numVertices: 0,
    buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
  },
  faceB: {
    numVertices: 0,
    buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
  },
});

const positionA = /*@__PURE__*/ Vec3.create();
const positionB = /*@__PURE__*/ Vec3.create();
const ab = /*@__PURE__*/ Vec3.create();

// TODO: use settings
// TODO: use initialDirection
export function collideSphereVsSphere(
  penetrationDepthModule: PenetrationDepthModule,
  collector: CollisionCollector,
  shapeA: Sphere,
  shapeB: Sphere,
  isometryA: Isometry,
  isometryB: Isometry,
  settings: CollisionSettings,
  bodyA: Body | null,
  bodyB: Body | null,
  initialDirection?: Vec3,
  subShapeIdA: number = 0,
  subShapeIdB: number = 0
) {
  result.reset();
  // @ts-ignore
  result.bodyA = bodyA;
  // @ts-ignore
  result.bodyB = bodyB;

  // get positions
  isometryA.matrix.getTranslation(positionA);
  isometryB.matrix.getTranslation(positionB);

  // get distance
  ab.subtractVectors(positionB, positionA);

  // exit if no contact
  if (ab.squaredLength() > squared(shapeA.radius + shapeB.radius)) {
    result.hasContact = false;
    collector.addMiss();
    return;
  }

  // set results
  result.hasContact = true;
  // @ts-ignore
  result.bodyA = bodyA;
  // @ts-ignore
  result.bodyB = bodyB;
  result.subShapeIdA = subShapeIdA;
  result.subShapeIdB = subShapeIdB;
  result.normalA.normalizeVector(ab);
  result.normalB.negateVector(result.normalA);
  result.contactPointA.addScaledToVector(positionA, result.normalA, shapeA.radius);
  result.contactPointB.addScaledToVector(positionB, result.normalB, shapeB.radius);
  result.momentArmA.subtractVectors(result.contactPointA, positionA);
  result.momentArmB.subtractVectors(result.contactPointB, positionB);
  result.penetration = shapeA.radius + shapeB.radius - ab.length();

  // normalize the normals
  result.normalA.normalizeVector(result.normalA);
  result.normalB.normalizeVector(result.normalB);

  collector.addHit(result);
}
