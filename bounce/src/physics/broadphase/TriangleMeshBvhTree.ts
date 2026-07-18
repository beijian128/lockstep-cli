import {
  createClass,
  LazyReferenceListType,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  PropertyDefinitionReferenceList,
  ReferenceListType,
  WithPool,
  props,
  InputType,
  PoolClass,
} from "monomorph";
import { TriangleMesh } from "../../shape/TriangleMesh";
import { Aabb } from "../../shape/Aabb";
import { Vec3 } from "../../math/Vec3";
import { Triangle } from "../../shape/Triangle";
import { Ray } from "../../shape/Ray";

export interface TriangleMeshBvhTreeBuildParams {
  mesh: TriangleMesh;
}

const bvhNodeProps = props({
  parent: LazyReferenceType<TriangleMeshBvhNode>((() => TriangleMeshBvhNode) as () => never),
  left: LazyReferenceType<TriangleMeshBvhNode>((() => TriangleMeshBvhNode) as () => never),
  right: LazyReferenceType<TriangleMeshBvhNode>((() => TriangleMeshBvhNode) as () => never),
  computedBounds: ChildType(Aabb, undefined, true),
  depth: NumberType(0, true),
  objects: LazyReferenceListType((() => Triangle)),
});

export class TriangleMeshBvhNode extends createClass<TriangleMeshBvhNode>()(bvhNodeProps) {
  /**
   * if bvh node is an internal node, this will be an empty list
   * if bvh node is a leaf node, this will contain refs to the objects in the leaf
   */
  // objects: Triangle[] = [];

  isLeaf() {
    return this.left === null && this.right === null;
  }

  isRoot() {
    return this.parent === null;
  }
}

function computeBounds(out: Aabb, objects: Triangle[]) {
  out.copy(objects[0].computedBounds);
  for (let i = 1; i < objects.length; i++) {
    out.unionAabb(objects[i].computedBounds);
  }
}

const centroidBounds = /*@__PURE__*/ Aabb.create();
const extent = /*@__PURE__*/ Vec3.create();

function sortByX(a: Triangle, b: Triangle) {
  return a.computedBounds.centroid.x - b.computedBounds.centroid.x;
}

function sortByY(a: Triangle, b: Triangle) {
  return a.computedBounds.centroid.y - b.computedBounds.centroid.y;
}

function sortByZ(a: Triangle, b: Triangle) {
  return a.computedBounds.centroid.z - b.computedBounds.centroid.z;
}

const sortByAxisFunctions = {
  0: sortByX,
  1: sortByY,
  2: sortByZ,
} as const;

function splitObjects(objects: Triangle[]) {
  if (objects.length < 2) {
    throw new Error("Cannot split fewer than 2 objects.");
  }

  // expand centroid bounds
  centroidBounds.min.fromArray([+Infinity, +Infinity, +Infinity]);
  centroidBounds.max.fromArray([-Infinity, -Infinity, -Infinity]);

  for (const obj of objects) {
    centroidBounds.expandToPoint(obj.computedBounds.centroid);
  }

  centroidBounds.computeExtents(extent);
  const axis = centroidBounds.computeLargestAxis();

  objects.sort(sortByAxisFunctions[axis]);
  let mid = Math.floor(objects.length / 2);
  if (mid <= 0 || mid >= objects.length) {
    mid = 1;
  }

  const leftObjects = objects.slice(0, mid);
  const rightObjects = objects.slice(mid);
  return [leftObjects, rightObjects] as [Triangle[], Triangle[]];
}

const triangleMeshBvhTreeProps = props({
  nodes: ReferenceListType(TriangleMeshBvhNode),
});

export class TriangleMeshBvhTree extends createClass<TriangleMeshBvhTree>()(triangleMeshBvhTreeProps) {
  // TODO: init this via constructor params
  intersectStack: TriangleMeshBvhNode[] = [];
  walkStack: TriangleMeshBvhNode[] = [];

  build(mesh: TriangleMesh, trianglePool: typeof Triangle.Pool) {
    const objects: Triangle[] = [];
    for (const triangle of mesh.triangles!) {
      objects.push(triangle);
    }

    const root = this.nodes.create({
      objects: {
        pool: trianglePool,
      },
    });
    this._buildRecursive(objects, root, null);
  }

  get root() {
    return this.nodes?.getAtIndex(0);
  }

  _buildRecursive(objects: Triangle[], node: TriangleMeshBvhNode, parent: TriangleMeshBvhNode | null) {
    node.parent = parent;
    node.depth = parent ? parent.depth + 1 : 0;
    computeBounds(node.computedBounds, objects);

    if (objects.length <= 2) {
      node.objects.length = 0;
      for (const object of objects) {
        node.objects.push(object as WithPool<Triangle>);
      }
      return;
    }

    const [leftObjects, rightObjects] = splitObjects(objects);

    if (leftObjects.length === 0 || rightObjects.length === 0) {
      node.objects.length = 0;
      for (const object of objects) {
        node.objects.push(object as WithPool<Triangle>);
      }
      return;
    }

    const left = this.nodes.create({
      objects: {
        pool: node.objects.pool,
      },
    });
    const right = this.nodes.create({
      objects: {
        pool: node.objects.pool,
      },
    });

    node.left = left;
    node.right = right;

    this._buildRecursive(leftObjects, left, node);
    this._buildRecursive(rightObjects, right, node);
  }

  intersectAabb(onHit: (triangle: Triangle) => boolean | undefined | void, aabb: Aabb) {
    // console.log("intersect body", body);
    if (!this.root) {
      return;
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
      if (!node.computedBounds.intersectsAabb(aabb)) {
        continue;
      }

      // if the node is not a leaf, push its children onto the stack and continue
      if (!node.isLeaf()) {
        stack.push(node.left!);
        stack.push(node.right!);
        continue;
      }

      // if the node is a leaf, check its objects
      for (const object of node.objects) {
        if (!aabb.intersectsAabb(object.computedBounds)) {
          continue;
        }

        if (onHit(object)) {
          return;
        }
      }
    }
  }

  walk(onNode: (node: TriangleMeshBvhNode) => boolean) {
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

  computeMaxDepth() {
    if (!this.root) {
      return 0;
    }

    let maxDepth = 0;
    this.walk(node => {
      if (node.depth > maxDepth) {
        maxDepth = node.depth;
      }
      return false;
    });
    return maxDepth;
  }

  castAabb(onHit: (triangle: Triangle) => boolean | undefined | void, bounds: Aabb, displacement: Vec3) {
    // exit if the tree is empty
    if (!this.root) {
      return;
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
      if (ray.intersectsAabb(nodeBounds) === false) {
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
        // expand the object aabb by the shape's aabb
        // skip if bounds do not collide
        bodyBounds.copy(body.computedBounds);
        bodyBounds.expandByVector(halfExtents);
        if (ray.intersectsAabb(bodyBounds) === false) {
          continue;
        }

        // visit the body
        if (onHit(body)) {
          return;
        }
      }
    }
  }

  castRay(onHit: (triangle: Triangle) => boolean | undefined | void, ray: Ray) {
    // exit if the tree is empty
    if (!this.root) {
      return;
    }

    // aabb cast is done by the following method
    // 1. shrink the shape aabb by its own extents down to a point
    // 2. expand the block aabb by the extents of the shape aabb
    // 3. cast the point by the displacement against the expanded block aabb (raycast vs aabb test)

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
      if (ray.intersectsAabb(nodeBounds) === false) {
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
        // expand the object aabb by the shape's aabb
        // skip if bounds do not collide
        bodyBounds.copy(body.computedBounds);
        if (ray.intersectsAabb(bodyBounds) === false) {
          continue;
        }

        // visit the body
        if (onHit(body)) {
          return;
        }
      }
    }
  }
}

const ray = /*@__PURE__*/ Ray.create();
const halfExtents = /*@__PURE__*/ Vec3.create();
const nodeBounds = /*@__PURE__*/ Aabb.create();
const bodyBounds = /*@__PURE__*/ Aabb.create();
