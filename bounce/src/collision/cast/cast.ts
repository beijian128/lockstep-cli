import {
  BooleanType,
  createClass,
  LazyReferenceType,
  NumberType,
  PropertyDefinition,
  props,
} from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { Face } from "../../physics/manifold/Face";
import { BackFaceMode, CollisionSettings } from "../collide/collide";
import { Body } from "../../physics/Body";

export const enum CastStatus {
  NotColliding,
  Colliding,
  Indeterminate,
}

const castResultProps = props({
  status: NumberType(CastStatus.Indeterminate) as PropertyDefinition<CastStatus, true>,
  hasContact: BooleanType(false),
  penetration: 0.0,
  contactPointA: Vec3,
  contactPointB: Vec3,
  normalA: Vec3,
  normalB: Vec3,
  momentArmA: Vec3,
  momentArmB: Vec3,
  surfaceNormalA: Vec3,
  surfaceNormalB: Vec3,
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  subShapeIdA: 0,
  subShapeIdB: 0,
  isBackFace: BooleanType(false),
  faceA: Face,
  faceB: Face,
  fraction: 0.0,
  isBackFaceHit: BooleanType(false),
});

export class CastResult extends createClass<CastResult>()(castResultProps) {
  /**
   * swaps the A and B data
   */
  swap() {
    this.contactPointA.swap(this.contactPointB);
    this.normalA.swap(this.normalB);
    this.momentArmA.swap(this.momentArmB);
    this.surfaceNormalA.swap(this.surfaceNormalB);

    const tempBody = this.bodyA;
    this.bodyA = this.bodyB;
    this.bodyB = tempBody;

    const tempSubShapeId = this.subShapeIdA;
    this.subShapeIdA = this.subShapeIdB;
    this.subShapeIdB = tempSubShapeId;

    this.faceA.swap(this.faceB);
  }

  getEarlyOutFraction(): number {
    return this.fraction > 0.0 ? this.fraction : -this.penetration;
  }
}

export class CastCollector {
  static initialEarlyOutFraction: number = 1.0 + 1e-4;
  earlyOutFraction: number = CastCollector.initialEarlyOutFraction;
  body2: Body | null = null;

  getEarlyOutFraction(): number {
    return this.earlyOutFraction;
  }

  getPositiveEarlyOutFraction(): number {
    return Math.max(Number.MIN_VALUE, this.earlyOutFraction);
  }

  reset() {
    this.earlyOutFraction = CastCollector.initialEarlyOutFraction;
    this.body2 = null;

    return this;
  }

  updateEarlyOutFraction(inFraction: number): void {
    if (inFraction <= this.earlyOutFraction) {
      this.earlyOutFraction = inFraction;
    }
  }

  addHit(result: CastResult): void {}

  addMiss(): void {}
}

export interface CastSettings extends CollisionSettings {
  backFaceModeConvex: BackFaceMode;
  backFaceModeTriangles: BackFaceMode;
  useShrunkenShapeAndConvexRadius: boolean;
  returnDeepestPoint: boolean;
}

export const enum QueryPrecision {
  approximate,
  precise,
  preciseWithContacts,
}
