import {
  createClass,
  InputType,
  LazyReferenceType,
  PoolClass,
  PropertyDefinitionReference,
  ReferenceListType,
  ReferenceType,
  props,
} from "monomorph";
import { Body } from "../Body";
import { Vec3 } from "../../math/Vec3";
import { Quat } from "../../math/Quat";
import { Mat4 } from "../../math/Mat4";
import { ReferenceFrame } from "../../constraints/BaseConstraint";

const localToWorldTransformA = /*@__PURE__*/ Mat4.create();
const point = /*@__PURE__*/ Vec3.create();

const contactManifoldProps = props({
  // meta data
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  subShapeIdA: 0,
  subShapeIdB: 0,
  nextContactManifold: LazyReferenceType<ContactManifold>((() => ContactManifold) as () => never),
  // geometric data
  baseTranslation: Vec3,
  firstWorldSpaceNormal: Vec3,
  worldSpaceNormal: Vec3,
  penetrationDepth: 0.0,
  numContacts: 0,
  contactPointsA: ReferenceListType(Vec3),
  contactPointsB: ReferenceListType(Vec3),
  lambdas: ReferenceListType(Vec3),
});

export class ContactManifold extends createClass<ContactManifold>()(contactManifoldProps) {
  get maxContacts(): number {
    return this.contactPointsA!.maxLength;
  }

  pushContactPoints(pointA: Vec3, pointB: Vec3): void {
    if (this.numContacts >= this.maxContacts) {
      throw new Error("contact manifold is full");
    }

    this.contactPointsA!.getAtIndex(this.numContacts)!.copy(pointA);
    this.contactPointsB!.getAtIndex(this.numContacts)!.copy(pointB);
    // this.lambdas!.getAtIndex(this.numContacts)!.copy(pointA);
    this.numContacts++;
  }

  get key(): string {
    return createContactPairKey(this.bodyA!, this.bodyB!);
  }

  copyLambda(other: ContactManifold, index: number): void {
    this.lambdas.getAtIndex(index)!.copy(other.lambdas.getAtIndex(index)!);
  }

  copyLambdas(other: ContactManifold): void {
    for (let i = 0; i < this.numContacts; i++) {
      this.lambdas.getAtIndex(i)!.copy(other.lambdas.getAtIndex(i)!);
    }
  }

  resetLambdas(): void {
    for (let i = 0; i < this.numContacts; i++) {
      this.lambdas.getAtIndex(i)!.zero();
    }
  }

  getContactPointA(out: Vec3, index: number): void {
    out.copy(this.contactPointsA.getAtIndex(index)!);
  }

  getContactPointB(out: Vec3, index: number): void {
    out.copy(this.contactPointsB.getAtIndex(index)!);
  }

  setContactPointA(point: Vec3, index: number): void {
    this.contactPointsA.getAtIndex(index)!.copy(point);
  }

  setContactPointB(point: Vec3, index: number): void {
    this.contactPointsB.getAtIndex(index)!.copy(point);
  }

  clear() {
    this.numContacts = 0;
  }

  /**
   * this function assumes that the contact points are stored in the local space of the corresponding body!
   */
  getWorldContactPointA(out: Vec3, index: number): void {
    const bodyA = this.bodyA!;
    localToWorldTransformA.fromRotationTranslation(bodyA.orientation, bodyA.computedCenterOfMassPosition);

    this.getContactPointA(out, index);
    out.transformVectorFromMat4(out, localToWorldTransformA);
  }

  getContactPointAInSpace(out: Vec3, index: number, space: ReferenceFrame): void {
    if (space === ReferenceFrame.world) {
      this.getWorldContactPointA(out, index);
    } else {
      this.getContactPointA(out, index);
    }
  }

  getCentroidA(out: Vec3): void {
    out.zero();

    for (let i = 0; i < this.numContacts; i++) {
      this.getContactPointA(point, i);
      out.addVectors(out, point);
    }

    out.scaleVector(out, 1 / this.numContacts);
  }

  getWorldCentroidA(out: Vec3): void {
    const bodyA = this.bodyA!;
    localToWorldTransformA.fromRotationTranslation(bodyA.orientation, bodyA.computedCenterOfMassPosition);

    this.getCentroidA(out);
    out.transformVectorFromMat4(out, localToWorldTransformA);
  }

  getCentroidAInSpace(out: Vec3, space: ReferenceFrame): void {
    if (space === ReferenceFrame.world) {
      this.getWorldCentroidA(out);
    } else {
      this.getCentroidA(out);
    }
  }

  containsBody(body: Body): boolean {
    return this.bodyA === body || this.bodyB === body;
  }
}

export class ContactManifoldPool {
  // the contact manifold pool
  contactManifoldPool: PoolClass<ContactManifold>;
  vec3Pool: PoolClass<Vec3>;

  numMaxManifolds: number;
  maxNumContacts: number;

  constructor(numMaxManifolds: number, numMaxContacts: number) {
    this.contactManifoldPool = new ContactManifold.Pool();
    this.vec3Pool = new Vec3.Pool();

    this.numMaxManifolds = numMaxManifolds;
    this.maxNumContacts = numMaxContacts;
  }

  createContactManifold(data: InputType<ContactManifold>): ContactManifold {
    data = data ?? {};

    if (data.contactPointsA) {
      data.contactPointsA.pool = this.vec3Pool;
    } else {
      data.contactPointsA = { pool: this.vec3Pool };
    }

    if (data.contactPointsB) {
      data.contactPointsB.pool = this.vec3Pool;
    } else {
      data.contactPointsB = { pool: this.vec3Pool };
    }

    if (data.lambdas) {
      data.lambdas.pool = this.vec3Pool;
    } else {
      data.lambdas = { pool: this.vec3Pool };
    }

    const manifold = ContactManifold.create(data, this.contactManifoldPool);

    // todo this behavior probably should change?
    // currently, we create all the points once the first time, and never destroy them.
    // they technically should be destroyed, but this is more efficient for this use case
    // since we will be reusing the same manifolds over and over again, so we should just
    // increment a numManifolds instead that is reset to 0
    if (manifold.contactPointsA.length >= this.maxNumContacts) {
      return manifold;
    }


    for (let i = 0; i < this.maxNumContacts; i++) {
      manifold.contactPointsA.create();
      manifold.contactPointsB.create();
      manifold.lambdas.create();
    }

    return manifold;
  }
}

const contactPairProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  firstContactManifold: ReferenceType(ContactManifold),
  translationAB: Vec3,
  rotationAB: Quat,
});

export class ContactPair extends createClass<ContactPair>()(contactPairProps) {
  get key(): string {
    return createContactPairKey(this.bodyA!, this.bodyB!);
  }
}

export function createContactPairKey(bodyA: Body, bodyB: Body): string {
  const keyA = `${bodyA.type}:${bodyA.poolIndex}`;
  const keyB = `${bodyB.type}:${bodyB.poolIndex}`;
  return keyA < keyB ? `${keyA}|${keyB}` : `${keyB}|${keyA}`;
}
