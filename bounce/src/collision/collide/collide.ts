import {
  BooleanType,
  createClass,
  LazyReferenceType,
  NumberType,
  PropertyDefinition,
  PropertyDefinitionReference,
  props,
} from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { Face } from "../../physics/manifold/Face";
import { Body } from "../../physics/Body";

export const enum CollisionStatus {
  NotColliding,
  Colliding,
  Indeterminate,
}

const collisionResultProps = props({
  status: NumberType(CollisionStatus.Indeterminate) as PropertyDefinition<CollisionStatus, true>,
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
});

export class CollisionResult extends createClass<CollisionResult>()(collisionResultProps) {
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

    // this.faceA.swap(this.faceB);
    const tempFace = this.faceA;
    this.faceA = this.faceB;
    this.faceB = tempFace;
  }
}

export class CollisionCollector {
  static initialEarlyOutFraction: number = Infinity;
  earlyOutFraction: number = CollisionCollector.initialEarlyOutFraction;
  body2: Body | null = null;

  getEarlyOutFraction(): number {
    return CollisionCollector.initialEarlyOutFraction;
  }

  getPositiveEarlyOutFraction(): number {
    return Math.max(Number.MIN_VALUE, this.earlyOutFraction);
  }

  reset() {
    this.earlyOutFraction = CollisionCollector.initialEarlyOutFraction;
    this.body2 = null;

    return this;
  }

  addHit(result: CollisionResult): void {}

  addMiss(): void {}
}

export const enum CollectFacesMode {
  CollectFaces,
  NoFaces,
}

export const enum ActiveEdgeMode {
  CollideOnlyWithActive,
  CollideWithAll,
}

export const enum BackFaceMode {
  IgnoreBackFaces,
  CollideWithBackFaces,
}

/*
{ maxSeparation: 0.02, collisionTolerance: 1e-4, activeEdgeMode: ActiveEdgeMode.CollideOnlyWithActive, collectFacesMode: CollectFacesMode.NoFaces, penetrationTolerance: 1e-4, activeEdgeMovementDirectionX: 0, activeEdgeMovementDirectionY: 0, activeEdgeMovementDirectionZ: 0, backFaceMode: BackFaceMode.IgnoreBackFaces }
*/

export interface CollisionSettings {
  /** maximum separation in meters between shapes that will generate collision information. increasing this can improve performance of fast-moving objects at the cost of accuracy and can cause jitter when resting on surfaces. decreasing it can improve accuracy and reduce jitter but may cause fast-moving objects to tunnel through thin geometry or miss collisions, especially if the `speculativeContactDistance` is also small.
   * @default 0.02
   */
  maxSeparation: number;
  collisionTolerance: number;
  activeEdgeMode: ActiveEdgeMode;
  collectFacesMode: CollectFacesMode;
  penetrationTolerance: number;
  activeEdgeMovementDirectionX: number;
  activeEdgeMovementDirectionY: number;
  activeEdgeMovementDirectionZ: number;
  backFaceMode: BackFaceMode;
}
