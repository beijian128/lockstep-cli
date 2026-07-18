import { NumberArray, PoolClass, WithPool } from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { Aabb } from "../../shape/Aabb";
import { Ray } from "../../shape/Ray";
import type { World } from "../../world";
import { Body, BodyType } from "../Body";
import { BodyPairsModule } from "./BodyPairsModule";
import { BvhNode, BvhTree, BvhTreeOptions } from "./BvhTree";
import { VisitBodyCallback } from '../../types';

export interface BvhModuleOptions {
  dynamicTreeOptions: BvhTreeOptions;
  staticTreeOptions: BvhTreeOptions;
}

export class BvhModule {
  _intersectTargetBody: Body | null;
  _createPairCallback(bodyB: Body) {
    if (bodyB !== this._intersectTargetBody) {
      this.pairs.createPair(this._intersectTargetBody!, bodyB);
    }
    return false;
  }

  bvhNodePool: PoolClass<BvhNode>;
  world: World;
  options: BvhModuleOptions;
  dynamicTree: BvhTree;
  staticTree: BvhTree;
  pairs: BodyPairsModule;

  bodiesThatDidRefit: Set<Body>;

  constructor(world: World, options?: Partial<BvhModuleOptions>) {
    this._intersectTargetBody = null;

    this.options = {
      dynamicTreeOptions: {
        expansionMargin: 0.1,
        maxDepth: 32,
        maxObjectsPerLeaf: 8,
      },
      staticTreeOptions: {
        expansionMargin: 0.1,
        maxDepth: 32,
        maxObjectsPerLeaf: 8,
      },
      ...options,
    };
    this.world = world;
    this.bvhNodePool = new BvhNode.Pool();
    this.dynamicTree = new BvhTree(this.options.dynamicTreeOptions, this.bvhNodePool, world.pools.body);
    this.staticTree = new BvhTree(this.options.staticTreeOptions, this.bvhNodePool, world.pools.body);
    this.pairs = new BodyPairsModule(world.pools.body, world.pools.bodyPairNode, world.pools.bodyPairEdge);
    this._createPairCallback = this._createPairCallback.bind(this);
    this.bodiesThatDidRefit = new Set<Body>();
  }

  removeBody(body: WithPool<Body>) {
    if (body.type === BodyType.static) {
      this.staticTree.remove(body, true);
    } else { // dynamic and kinematic
      this.dynamicTree.remove(body, true);
    }
    this.pairs.destroyAllPairsOfOne(body);
  }

  toArray(array: NumberArray, startOffset: number): number {
    this.updateDirtyBodies();
    startOffset = this.bvhNodePool.toArray(array, startOffset);
    startOffset = this.world.pools.bodyPairNode.toArray(array, startOffset);
    startOffset = this.world.pools.bodyPairEdge.toArray(array, startOffset);
    array[startOffset++] = this.dynamicTree.root?.poolIndex ?? -1;
    array[startOffset++] = this.dynamicTree.root?.poolVersion ?? -1;
    array[startOffset++] = this.staticTree.root?.poolIndex ?? -1;
    array[startOffset++] = this.staticTree.root?.poolVersion ?? -1;
    startOffset = this.dynamicTree.bodyToBvhNodeMap.toArray(array, startOffset);
    startOffset = this.staticTree.bodyToBvhNodeMap.toArray(array, startOffset);
    return startOffset;
  }

  fromArray(array: NumberArray, startOffset: number): number {
    this.dynamicTree.dirtyObjects.clear();
    this.staticTree.dirtyObjects.clear();

    let startOffsetBodyPairNode;

    // startOffset not advanced until following line, since there are circular references
    this.bvhNodePool.fromArrayNoReferences(array, startOffset);
    startOffset = this.bvhNodePool.fromArrayOnlyReferences(array, {
      left: this.bvhNodePool,
      right: this.bvhNodePool,
      parent: this.bvhNodePool,
      objects: this.world.pools.body,
    }, startOffset);

    startOffsetBodyPairNode = startOffset;
    startOffset = this.world.pools.bodyPairNode.fromArrayNoReferences(array, startOffset);

    this.world.pools.bodyPairEdge.fromArrayNoReferences(array, startOffset);
    startOffset = this.world.pools.bodyPairEdge.fromArrayOnlyReferences(array, {
      node: this.world.pools.bodyPairNode,
      next: this.world.pools.bodyPairEdge,
      prev: this.world.pools.bodyPairEdge,
    }, startOffset);

    this.world.pools.bodyPairNode.fromArrayOnlyReferences(array, {
      bodyA: this.world.pools.body,
      bodyB: this.world.pools.body,
      edgeA: this.world.pools.bodyPairEdge,
      edgeB: this.world.pools.bodyPairEdge,
    }, startOffsetBodyPairNode);

    const dynamicTreeRootPoolIndex = array[startOffset++];
    const dynamicTreeRootPoolVersion = array[startOffset++];
    const staticTreeRootPoolIndex = array[startOffset++];
    const staticTreeRootPoolVersion = array[startOffset++];

    if (dynamicTreeRootPoolIndex >= 0) {
      this.dynamicTree.root = this.bvhNodePool.array[dynamicTreeRootPoolIndex];
      if (dynamicTreeRootPoolVersion !== this.dynamicTree.root.poolVersion) {
        this.dynamicTree.root = null;
      }
    } else {
      this.dynamicTree.root = null;
    }

    if (staticTreeRootPoolIndex >= 0) {
      this.staticTree.root = this.bvhNodePool.array[staticTreeRootPoolIndex];
      if (staticTreeRootPoolVersion !== this.staticTree.root.poolVersion) {
        this.staticTree.root = null;
      }
    } else {
      this.staticTree.root = null;
    }

    startOffset = this.dynamicTree.bodyToBvhNodeMap.fromArray(array, startOffset);
    startOffset = this.staticTree.bodyToBvhNodeMap.fromArray(array, startOffset);

    return startOffset;
  }

  markStaticBodyAsDirty(body: WithPool<Body>) {
    this.staticTree.markObjectAsDirty(body);
  }

  markDynamicBodyAsDirty(body: WithPool<Body>) {
    this.dynamicTree.markObjectAsDirty(body);
  }

  updateDirtyBodies() {
    for (const body of this.dynamicTree.dirtyObjects) {
      this.dynamicTree.update(body, false);
    }

    for (const body of this.staticTree.dirtyObjects) {
      for (const pair of this.pairs.iteratePairsOfOne(body)) {
        const otherBody = pair.bodyA === body ? pair.bodyB! : pair.bodyA!;
        this.dynamicTree.dirtyObjects.add(otherBody as WithPool<Body>);
      }
      this.pairs.destroyAllPairsOfOne(body);
      this.staticTree.update(body, false);
    }
    this.staticTree.dirtyObjects.clear();

    for (const body of this.dynamicTree.dirtyObjects) {
      this.pairs.destroyAllPairsOfOne(body);
      this._intersectTargetBody = body;
      this.dynamicTree.intersectBody(this._createPairCallback, body, false);
      this.staticTree.intersectBody(this._createPairCallback, body, false);
    }

    this.dynamicTree.dirtyObjects.clear();
  }

  addDynamicBody(body: WithPool<Body>) {
    this.dynamicTree.insert(body);
    this._intersectTargetBody = body;
    this.dynamicTree.intersectBody(this._createPairCallback, body);
    this.staticTree.intersectBody(this._createPairCallback, body);
  }

  addKinematicBody(body: WithPool<Body>) {
    this.dynamicTree.insert(body);
    this._intersectTargetBody = body;
    this.dynamicTree.intersectBody(this._createPairCallback, body);
    this.staticTree.intersectBody(this._createPairCallback, body);
  }

  addStaticBody(body: WithPool<Body>) {
    this.staticTree.insert(body);
    this._intersectTargetBody = body;
    this.dynamicTree.intersectBody(this._createPairCallback, body);
    this.staticTree.intersectBody(this._createPairCallback, body);
  }

  removeDynamicBody(body: WithPool<Body>) {
    this.dynamicTree.remove(body, true);
    this.pairs.destroyAllPairsOfOne(body);
  }

  removeKinematicBody(body: WithPool<Body>) {
    this.dynamicTree.remove(body, true);
    this.pairs.destroyAllPairsOfOne(body);
  }

  removeStaticBody(body: WithPool<Body>) {
    this.staticTree.remove(body, true);
    this.pairs.destroyAllPairsOfOne(body);
  }

  *iteratePairs() {
    this.updateDirtyBodies();
    for (const node of this.pairs.iteratePairs()) {
      // skip sleeping bodies
      const bodyA = node.bodyA!;
      const bodyB = node.bodyB!;

      if (
        (bodyA.type !== BodyType.dynamic && bodyB.type !== BodyType.dynamic)
        || (bodyB.type === BodyType.static && bodyA.isSleeping) // bodyA must be dynamic based on the first condition
        // we already know bodyA must be dynamic if either body is dynamic, because the logic in BodyPairsModule's
        // createPair() method, so between that and the first condiiton, we do NOT need this last check:
        // || (bodyA.type === BodyType.static && bodyB.isSleeping)
      ) {
        continue;
      }

      yield node;
    }
  }

  visitBodiesWithCollision(visitCallback: VisitBodyCallback, aabb: Aabb, belongsToGroups: number, collidesWithGroups: number) {
    // this.updateDirtyBodies();
    this.dynamicTree.visitBodiesWithCollision(visitCallback, aabb, belongsToGroups, collidesWithGroups, false);
    this.staticTree.visitBodiesWithCollision(visitCallback, aabb, belongsToGroups, collidesWithGroups, false);
  }

  visitBodiesWithCast(
    visitCallback: VisitBodyCallback,
    aabb: Aabb,
    displacement: Vec3,
    belongsToGroups: number,
    collidesWithGroups: number
  ) {
    // this.updateDirtyBodies();
    this.dynamicTree.visitBodiesWithCast(visitCallback, aabb, displacement, belongsToGroups, collidesWithGroups, false);
    this.staticTree.visitBodiesWithCast(visitCallback, aabb, displacement, belongsToGroups, collidesWithGroups, false);
  }

  raycastBodies(visitCallback: VisitBodyCallback, ray: Ray, belongsToGroups: number, collidesWithGroups: number) {
    // this.updateDirtyBodies();
    this.dynamicTree.raycastBodies(visitCallback, ray, belongsToGroups, collidesWithGroups, false);
    this.staticTree.raycastBodies(visitCallback, ray, belongsToGroups, collidesWithGroups, false);
  }
}
