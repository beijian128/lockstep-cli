import {
  createClass,
  LazyReferenceListType,
  LazyReferenceType,
  MonomorphInstance,
  ChildType,
  PropertyDefinitionReference,
  PropertyDefinitionReferenceList,
  InputType,
  PoolClass,
  WithPool,
  props,
} from "monomorph";
import { Aabb } from "../../shape/Aabb";
import { assert } from "../../helpers";
import { Vec3 } from "../../math/Vec3";
import { Body } from "../Body";
import { Ray } from "../../shape/Ray";
import { shouldPairCollide } from "../CollisionFilter";
import { VisitBodyCallback } from '../../types';

const leftAabb = /*@__PURE__*/ Aabb.create();
const rightAabb = /*@__PURE__*/ Aabb.create();
const centroidBounds = /*@__PURE__*/ Aabb.create();
const extent = /*@__PURE__*/ Vec3.create();
const ray = /*@__PURE__*/ Ray.create();
const halfExtents = /*@__PURE__*/ Vec3.create();
const nodeBounds = /*@__PURE__*/ Aabb.create();
const bodyBounds = /*@__PURE__*/ Aabb.create();

const bvhNodeProps = props({
  parent: LazyReferenceType<BvhNode>((() => BvhNode) as () => never),
  left: LazyReferenceType<BvhNode>((() => BvhNode) as () => never),
  right: LazyReferenceType<BvhNode>((() => BvhNode) as () => never),
  computedBounds: ChildType(Aabb, undefined, true),
  height: 0,
  objects: LazyReferenceListType((() => Body)),
});

export class BvhNode extends createClass<BvhNode>()(bvhNodeProps) {
  // objects: Body[] = [];

  isLeaf() {
    return this.left === null && this.right === null;
  }

  isRoot() {
    return this.parent === null;
  }
}

function sortByX(a: Body, b: Body) {
  return a.computedBounds.centroid.x - b.computedBounds.centroid.x;
}

function sortByY(a: Body, b: Body) {
  return a.computedBounds.centroid.y - b.computedBounds.centroid.y;
}

function sortByZ(a: Body, b: Body) {
  return a.computedBounds.centroid.z - b.computedBounds.centroid.z;
}

const sortByAxisFunctions = {
  0: sortByX,
  1: sortByY,
  2: sortByZ,
} as const;

export type BvhTreeOptions = {
  maxDepth: number;
  maxObjectsPerLeaf: number;
  expansionMargin: number;
};

const sortedObjects: WithPool<Body>[] = [];

export class BvhTree {
  options: BvhTreeOptions;
  bvhTreeNodes: typeof BvhNode.ReferenceList;
  bodyToBvhNodeMap: typeof BvhNode.ReferenceList;
  bodyPool: typeof Body.Pool;
  root: BvhNode | null = null;

  optimizeQueue: BvhNode[];
  optimizeQueueHead: number;

  intersectStack: BvhNode[];

  walkStack: BvhNode[];

  dirtyObjects: Set<WithPool<Body>>;

  constructor(options: BvhTreeOptions, bvhNodePool: typeof BvhNode.Pool, bodyPool: typeof Body.Pool) {
    this.options = options;
    this.bodyPool = bodyPool;
    this.bvhTreeNodes = new BvhNode.ReferenceList(bvhNodePool);
    this.bodyToBvhNodeMap = new BvhNode.ReferenceList(bvhNodePool);
    this.root = null;

    this.optimizeQueue = [];
    this.optimizeQueueHead = 0;

    this.intersectStack = [];

    this.walkStack = [];

    this.dirtyObjects = new Set<WithPool<Body>>();
  }

  markObjectAsDirty(object: WithPool<Body>) {
    this.dirtyObjects.add(object);
  }

  updateDirtyObjects() {
    for (const object of this.dirtyObjects) {
      this.update(object, false);
    }
    this.dirtyObjects.clear();
  }

  rebalance(node: BvhNode): BvhNode {
    if (node.isLeaf() || node.height < 2) {
      return node;
    }

    const left = node.left!;
    const right = node.right!;
    const balance = right.height - left.height;

    // Rotate right up
    if (balance > 1) {
      const rightLeft = right.left!;
      const rightRight = right.right!;

      // Swap node and right
      right.left = node;
      right.parent = node.parent;
      node.parent = right;

      if (right.parent) {
        if (right.parent.left === node) {
          right.parent.left = right;
        } else {
          right.parent.right = right;
        }
      } else {
        this.root = right;
      }

      if (rightLeft.height > rightRight.height) {
        right.right = rightLeft;
        node.right = rightRight;
        rightRight.parent = node;

        node.computedBounds.unionAabbs(left.computedBounds, rightRight.computedBounds);
        right.computedBounds.unionAabbs(node.computedBounds, rightLeft.computedBounds);

        node.height = Math.max(left.height, rightRight.height) + 1;
        right.height = Math.max(node.height, rightLeft.height) + 1;
      } else {
        right.right = rightRight;
        node.right = rightLeft;
        rightLeft.parent = node;

        node.computedBounds.unionAabbs(left.computedBounds, rightLeft.computedBounds);
        right.computedBounds.unionAabbs(node.computedBounds, rightRight.computedBounds);

        node.height = Math.max(left.height, rightLeft.height) + 1;
        right.height = Math.max(node.height, rightRight.height) + 1;
      }

      return right;
    }

    // Rotate left up
    if (balance < -1) {
      const leftLeft = left.left!;
      const leftRight = left.right!;

      // Swap node and left
      left.left = node;
      left.parent = node.parent;
      node.parent = left;

      if (left.parent) {
        if (left.parent.left === node) {
          left.parent.left = left;
        } else {
          left.parent.right = left;
        }
      } else {
        this.root = left;
      }

      if (leftLeft.height > leftRight.height) {
        left.right = leftLeft;
        node.left = leftRight;
        leftRight.parent = node;

        node.computedBounds.unionAabbs(right.computedBounds, leftRight.computedBounds);
        left.computedBounds.unionAabbs(node.computedBounds, leftLeft.computedBounds);

        node.height = Math.max(right.height, leftRight.height) + 1;
        left.height = Math.max(node.height, leftLeft.height) + 1;
      } else {
        left.right = leftRight;
        node.left = leftLeft;
        leftLeft.parent = node;

        node.computedBounds.unionAabbs(right.computedBounds, leftLeft.computedBounds);
        left.computedBounds.unionAabbs(node.computedBounds, leftRight.computedBounds);

        node.height = Math.max(right.height, leftLeft.height) + 1;
        left.height = Math.max(node.height, leftRight.height) + 1;
      }

      return left;
    }

    return node;
  }

  refit(node: BvhNode | null) {
    let didRefit = false;
    while (node) {
      didRefit = true;
      if (node.isLeaf()) {
        node.computedBounds.min.fromArray([+Infinity, +Infinity, +Infinity]);
        node.computedBounds.max.fromArray([-Infinity, -Infinity, -Infinity]);

        for (const object of node.objects) {
          node.computedBounds.unionAabb(object.computedExpandedBounds);
        }

        node.height = 0;
      } else {
        const left = node.left!;
        const right = node.right!;

        node.computedBounds.unionAabbs(left.computedBounds, right.computedBounds);
        node.height = Math.max(left.height, right.height) + 1;

        if (node.height > 2) {
          // this.tryRotation(node);
          this.rebalance(node);
        }
      }

      node = node.parent;
    }

    return didRefit;
  }

  optimizeOncePerFrame(maxNodesToCheck: number) {
    if (!this.root) {
      return;
    }

    const queue = this.optimizeQueue;
    let head = this.optimizeQueueHead;
    let tail = 0;

    // init the queue if empty
    if (head === 0 && queue.length === 0) {
      queue.push(this.root);
      tail = 1;
    } else {
      tail = queue.length;
    }

    let count = 0;

    while (head < tail && count < maxNodesToCheck) {
      const node = queue[head++];
      if (!node.isLeaf()) {
        // this.tryRotation(node);
        this.rebalance(node);
        count++;

        if (node.left) {
          queue.push(node.left);
        }

        if (node.right) {
          queue.push(node.right);
        }
      }
    }

    // reset if done or save head for next call
    if (head >= queue.length) {
      queue.length = 0;
      this.optimizeQueueHead = 0;
    } else {
      this.optimizeQueueHead = head;
    }
  }

  getBodyNode(body: Body) {
    return this.bodyToBvhNodeMap.getAtIndex(body.poolIndex) as WithPool<BvhNode> | null;
  }

  setBodyNode(body: Body | WithPool<Body>, node: BvhNode | WithPool<BvhNode> | null) {
    this.bodyToBvhNodeMap.setAtIndex(body.poolIndex, node as WithPool<BvhNode> | null);
  }

  splitObjects(outLeft: BvhNode, outRight: BvhNode, nodeToSplit: BvhNode) {
    const objects = nodeToSplit.objects;
    const leftObjects = outLeft.objects;
    const rightObjects = outRight.objects;

    if (objects.length < 2) {
      throw new Error("Cannot split fewer than 2 objects.");
    }

    // expand centroid bounds
    centroidBounds.min.fromArray([+Infinity, +Infinity, +Infinity]);
    centroidBounds.max.fromArray([-Infinity, -Infinity, -Infinity]);

    sortedObjects.length = 0;
    for (const obj of objects) {
      centroidBounds.expandToPoint(obj.computedBounds.centroid);
      sortedObjects.push(obj);
    }

    centroidBounds.computeExtents(extent);
    const axis = centroidBounds.computeLargestAxis();

    sortedObjects.sort(sortByAxisFunctions[axis]);
    let mid = Math.floor(sortedObjects.length / 2);
    if (mid <= 0 || mid >= sortedObjects.length) {
      mid = 1;
    }

    for (let i = 0; i < mid; i++) {
      leftObjects.push(sortedObjects[i]);
      this.setBodyNode(sortedObjects[i], outLeft);
    }

    for (let i = mid; i < sortedObjects.length; i++) {
      rightObjects.push(sortedObjects[i]);
      this.setBodyNode(sortedObjects[i], outRight);
    }
  }

  createBvhNode() {
    return this.bvhTreeNodes.create({
      objects: {
        pool: this.bodyPool,
      },
    });
  };

  destroyBvhNode(node: WithPool<BvhNode>) {
    // this.nodes.remove(node);
    node.destroy();
  }

  insert(bodyToInsert: WithPool<Body>) {
    bodyToInsert.computedExpandedBounds.expandAabb(bodyToInsert.computedBounds, this.options.expansionMargin);

    // case: tree is empty
    if (!this.root) {
      const root = this.createBvhNode();
      root.computedBounds.copy(bodyToInsert.computedExpandedBounds);
      root.objects.push(bodyToInsert);
      root.height = 0;
      this.root = root;
      this.setBodyNode(bodyToInsert, root);
      return true;
    }

    // find the best-fit leaf node
    let best = this.root;
    while (!best.isLeaf()) {
      const left = best.left!;
      const right = best.right!;

      leftAabb.unionAabbs(best.computedBounds, left.computedBounds);
      rightAabb.unionAabbs(best.computedBounds, right.computedBounds);

      const leftCost = leftAabb.computeSurfaceArea();
      const rightCost = rightAabb.computeSurfaceArea();

      best = leftCost < rightCost ? left : right;
    }

    // #v-ifdef DEV
    // dev assert best.isLeaf();
    assert(best.isLeaf(), "Expected best node to be a leaf node.");
    // #v-endif

    // case: best leaf node is not full
    if (best.objects.length < this.options.maxObjectsPerLeaf || best.height >= this.options.maxDepth) {
      best.objects.push(bodyToInsert);
      best.computedBounds.unionAabb(bodyToInsert.computedExpandedBounds);
      this.setBodyNode(bodyToInsert, best);
      // bodyToInsert.nodeOnBody = best;
      return this.refit(best);
    }

    // case: best leaf node is full, need to split
    const left = this.createBvhNode();
    const right = this.createBvhNode();

    // partition the objects in the two new leaves
    // we push the object to best temporarily so it can be included in the split
    best.objects.push(bodyToInsert);
    this.splitObjects(left, right, best);
    // we clear best's objects now
    best.objects.length = 0;

    // update left leaf
    left.computedBounds.copy(left.objects.getAtIndex(0)!.computedExpandedBounds);
    for (let i = 1; i < left.objects.length; i++) {
      left.computedBounds.unionAabb(left.objects.getAtIndex(i)!.computedExpandedBounds);
    }
    left.parent = best;
    left.height = 0;

    // update right leaf
    right.computedBounds.copy(right.objects.getAtIndex(0)!.computedExpandedBounds);
    for (let i = 1; i < right.objects.length; i++) {
      right.computedBounds.unionAabb(right.objects.getAtIndex(i)!.computedExpandedBounds);
    }
    right.parent = best;
    right.height = 0;

    // update best node
    best.left = left;
    best.right = right;
    best.computedBounds.unionAabbs(left.computedBounds, right.computedBounds);
    best.height = 1;

    return this.refit(best);
  }

  remove(bodyToRemove: WithPool<Body>, shouldRemoveFromDirtyObjects: boolean = false) {
    const node = this.getBodyNode(bodyToRemove);

    if (shouldRemoveFromDirtyObjects) {
      this.dirtyObjects.delete(bodyToRemove);
    }

    if (!node) {
      return;
    }

    const wasFoundAndRemoved = node.objects.remove(bodyToRemove) > -1;
    if (!wasFoundAndRemoved) {
      return;
    }

    this.setBodyNode(bodyToRemove, null);

    // If there are still objects in the node, just refit and exit
    if (node.objects.length > 0) {
      return this.refit(node);
    }

    // If the node is the root, and it's now empty
    if (node.isRoot()) {
      this.destroyBvhNode(node);
      this.root = null;
      return false;
    }

    const parent = node.parent!;
    const sibling = parent.left === node ? parent.right! : parent.left!;

    sibling.parent = parent.parent;
    if (parent.isRoot()) {
      this.root = sibling;
    } else {
      const grandparent = parent.parent!;
      if (grandparent.left === parent) {
        grandparent.left = sibling;
      } else {
        grandparent.right = sibling;
      }
    }

    this.destroyBvhNode(parent as WithPool<BvhNode>);
    this.destroyBvhNode(node);

    return this.refit(sibling);
  }

  update(object: WithPool<Body>, shouldUpdateDirtyObjects: boolean = true) {
    // if (shouldUpdateDirtyObjects) {
    //   this.updateDirtyObjects();
    // }

    const node = this.getBodyNode(object);
    if (!node) {
      this.insert(object);
      return false;
    }

    // avoid refit if there will be no change to node bounds
    if (node.computedBounds.enclosesAabb(object.computedBounds)) {
      return false;
    }

    this.remove(object);
    return this.insert(object);
  }

  intersectBody(onHit: (Body: Body) => boolean | undefined | void, bodyToIntersect: Body, shouldUpdateDirtyObjects: boolean = true) {
    if (!this.root) {
      return;
    }

    if (shouldUpdateDirtyObjects) {
      this.updateDirtyObjects();
    }

    const stack = this.intersectStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop();

      if (!node) {
        continue;
      }

      // skip this node if it doesn't intersect the AABB
      if (!node.computedBounds.intersectsAabb(bodyToIntersect.computedBounds)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const otherBody of node.objects) {
        if (
          (bodyToIntersect === otherBody)
          || !shouldPairCollide(bodyToIntersect.belongsToGroups, bodyToIntersect.collidesWithGroups, otherBody.belongsToGroups, otherBody.collidesWithGroups)
          || !bodyToIntersect.computedBounds.intersectsAabb(otherBody.computedBounds)
        ) {
          continue;
        }

        if (onHit(otherBody)) {
          return;
        }
      }
    }
  }

  intersectAabb(onHit: (Body: Body) => boolean, bounds: Aabb, shouldUpdateDirtyObjects: boolean = true) {
    if (!this.root) {
      return;
    }

    if (shouldUpdateDirtyObjects) {
      this.updateDirtyObjects();
    }

    const stack = this.intersectStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop() as WithPool<BvhNode>;

      // skip this node if it doesn't intersect the AABB
      if (!node.computedBounds.intersectsAabb(bounds)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const body of node.objects) {
        if (!bounds.intersectsAabb(body.computedBounds)) {
          continue;
        }

        if (onHit(body)) {
          return;
        }
      }
    }
  }

  walk(onNode: (node: BvhNode) => boolean) {
    if (!this.root) {
      return;
    }

    const stack = this.walkStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop();

      if (!node) {
        continue;
      }

      if (onNode(node)) {
        return;
      }

      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
      }
    }
  }

  isEmpty() {
    return this.root === null;
  }

  visitBodiesWithCollision(
    visitCallback: VisitBodyCallback,
    bounds: Aabb,
    belongsToGroups: number,
    collidesWithGroups: number,
    shouldUpdateDirtyObjects: boolean = true
  ): void {
    // exit if the tree is empty
    if (!this.root) {
      return;
    }

    if (shouldUpdateDirtyObjects) {
      this.updateDirtyObjects();
    }

    const stack = this.intersectStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop();

      // skip this node if it doesn't intersect the AABB
      if (!node || !node.computedBounds.intersectsAabb(bounds)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const body of node.objects) {
        if (
          !shouldPairCollide(body.belongsToGroups, body.collidesWithGroups, belongsToGroups, collidesWithGroups)
          || !body.computedBounds.intersectsAabb(bounds)
        ) {
          continue;
        }

        // early exit if true returned
        if (visitCallback(body)) {
          return;
        }
      }
    }
  }

  raycastBodies(
    visitCallback: VisitBodyCallback,
    ray: Ray,
    belongsToGroups: number,
    collidesWithGroups: number,
    shouldUpdateDirtyObjects: boolean = true
  ) {
    // exit if the tree is empty
    if (!this.root) {
      return;
    }

    if (shouldUpdateDirtyObjects) {
      this.updateDirtyObjects();
    }

    const stack = this.intersectStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop();

      if (!node) {
        continue;
      }

      // skip branch if the node's aabb does not intersect with the ray
      nodeBounds.copy(node.computedBounds);
      if (!ray.intersectsAabb(nodeBounds)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const body of node.objects) {
        if (
          !shouldPairCollide(body.belongsToGroups, body.collidesWithGroups, belongsToGroups, collidesWithGroups)
        ) {
          continue;
        }

        // skip if bounds do not collide
        bodyBounds.copy(body.computedBounds);
        if (!ray.intersectsAabb(bodyBounds)) {
          continue;
        }

        // early exit if true returned
        if (visitCallback(body)) {
          return;
        }
      }
    }
  }

  visitBodiesWithCast(
    visitCallback: VisitBodyCallback,
    bounds: Aabb,
    displacement: Vec3,
    belongsToGroups: number,
    collidesWithGroups: number,
    shouldUpdateDirtyObjects: boolean = true
  ): void {
    // exit if the tree is empty
    if (!this.root) {
      return;
    }

    if (shouldUpdateDirtyObjects) {
      this.updateDirtyObjects();
    }

    // aabb cast is done by the following method
    // 1. shrink the shape aabb by its own extents down to a point
    // 2. expand the block aabb by the extents of the shape aabb
    // 3. cast the point by the displacement against the expanded block aabb (raycast vs aabb test)

    bounds.computeCentroid(ray.origin);
    ray.direction.normalizeVector(displacement);
    ray.length = displacement.length();

    bounds.computeHalfExtents(halfExtents);

    const stack = this.intersectStack;
    stack.length = 0;
    stack.push(this.root);

    while (stack.length > 0) {
      const node = stack.pop();

      if (!node) {
        continue;
      }

      // skip branch if the node's expanded aabb does not intersect with the shape's ray
      nodeBounds.copy(node.computedBounds);
      nodeBounds.expandByVector(halfExtents);
      if (!ray.intersectsAabb(nodeBounds)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const body of node.objects) {
        if (
          !shouldPairCollide(body.belongsToGroups, body.collidesWithGroups, belongsToGroups, collidesWithGroups)
        ) {
          continue;
        }

        // expand the object aabb by the shape's aabb
        // skip if bounds do not collide
        bodyBounds.copy(body.computedBounds);
        bodyBounds.expandByVector(halfExtents);
        if (!ray.intersectsAabb(bodyBounds)) {
          continue;
        }

        // early exit if true returned
        if (visitCallback(body)) {
          return;
        }
      }
    }
  }
}
