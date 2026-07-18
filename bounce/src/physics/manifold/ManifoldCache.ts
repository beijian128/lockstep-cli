import { PoolClass, type NumberArray } from "monomorph";
import { ContactManifold, ContactManifoldPool } from "./ContactManifold";
import { ContactPair } from "./ContactManifold";
import { destroyAllInstancesInPool } from "../../helpers";
import { Body } from "../Body";

export interface ManifoldCacheOptions {
  maxContactManifolds: number;
  maxContactPairs: number;
}

export class ManifoldCache {
  options: ManifoldCacheOptions;

  /**
   * the allocation of contact manifolds
   */
  manifolds: ContactManifoldPool;

  /**
   * the key is a string of the form (BodyIdA|SubShapeIdA,BodyIdB|SubShapeIdB), where BodyIdA < BodyIdB. if no SubShape is involved for a Body, the SubShapeId is 0
   * the value is the structId of the ContactManifold
   */
  manifoldMap: Map<string, ContactManifold>;

  /**
   * the allocation of contact pairs
   */
  pairs: PoolClass<ContactPair>;

  /**
   * the key is a string of the form (BodyIdA,BodyIdB), where BodyIdA < BodyIdB.
   * the value is the structId of the ContactPair, which points to the first contact manifold in the linked list of contact manifolds for that pair of bodies
   */
  pairMap: Map<string, ContactPair>;

  constructor(options?: Partial<ManifoldCacheOptions>) {
    this.options = {
      maxContactManifolds: Infinity,
      maxContactPairs: Infinity,
      ...(options ?? {}),
    };
    this.manifolds = new ContactManifoldPool(this.options.maxContactManifolds, 4);
    this.manifoldMap = new Map();

    this.pairs = new ContactPair.Pool(this.options.maxContactPairs);
    this.pairMap = new Map();
  }

  toArray(array: NumberArray, startOffset: number): number {
    startOffset = this.manifolds.vec3Pool.toArray(array, startOffset);
    startOffset = this.manifolds.contactManifoldPool.toArray(array, startOffset);
    startOffset = this.pairs.toArray(array, startOffset);
    return startOffset;
  }

  fromArray(
    array: NumberArray,
    references: {
      body: PoolClass<Body>;
    },
    startOffset: number,
  ): number {
    startOffset = this.manifolds.vec3Pool.fromArray(array, startOffset);
    // startOffset not advanced until following line, since there are circular references
    this.manifolds.contactManifoldPool.fromArrayNoReferences(array, startOffset);
    startOffset = this.manifolds.contactManifoldPool.fromArrayOnlyReferences(array, {
      bodyA: references.body,
      bodyB: references.body,
      contactPointsA: this.manifolds.vec3Pool,
      contactPointsB: this.manifolds.vec3Pool,
      lambdas: this.manifolds.vec3Pool,
      nextContactManifold: this.manifolds.contactManifoldPool,
    }, startOffset);
    startOffset = this.pairs.fromArray(array, {
      bodyA: references.body,
      bodyB: references.body,
      firstContactManifold: this.manifolds.contactManifoldPool,
    }, startOffset);
    this.rebuildMaps();
    return startOffset;
  }

  /**
   * this method exists to support the History class
   * see StructModule.rebuildMaps for reference on how to achieve this in general
   * this should happen AFTER the world has rebuilt its base maps, to ensure that the manifold and pair struct data is accessible
   */
  rebuildMaps(): void {
    // 1. rebuild the manifoldMap
    this.manifoldMap.clear();
    for (const manifold of this.manifolds.contactManifoldPool) {
      if (manifold) {
        this.manifoldMap.set(manifold.key, manifold);
      }
    }

    // 2. rebuild the pairMap
    this.pairMap.clear();
    for (const pair of this.pairs) {
      if (pair) {
        this.pairMap.set(pair.key, pair);
      }
    }
  }

  clear(): void {
    // 1. clear the manifolds
    this.manifoldMap.clear();
    destroyAllInstancesInPool(this.manifolds.contactManifoldPool);

    // 2. clear the pairs
    this.pairMap.clear();
    destroyAllInstancesInPool(this.pairs);
  }
}
