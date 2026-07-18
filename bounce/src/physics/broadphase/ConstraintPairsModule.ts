import {
  createClass,
  LazyReferenceType,
  NumberType,
  PoolClass,
  PropertyDefinition,
  PropertyDefinitionReference,
  ReferenceType,
  props,
} from "monomorph";
import { Body, BodyType } from "../Body";
import { type ConstraintInterface, baseConstraintProps, ConstraintType } from "../../constraints/BaseConstraint";
import { PointConstraint } from "../../constraints/PointConstraint";
import { FixedConstraint } from "../../constraints/FixedConstraint";
import { DistanceConstraint } from "../../constraints/DistanceConstraint";
import { HingeConstraint } from "../../constraints/HingeConstraint";
import { Constraint } from "../../constraints/types";

// baseConstraintProps;

const constraintPairNodeProps = props({
  bodyA: LazyReferenceType<Body>((() => Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => Body) as () => never),
  edgeA: LazyReferenceType<ConstraintPairEdge>((() => ConstraintPairEdge) as () => never),
  edgeB: LazyReferenceType<ConstraintPairEdge>((() => ConstraintPairEdge) as () => never),
  constraintType: NumberType(ConstraintType.pointConstraint) as PropertyDefinition<ConstraintType, true>,
  constraintPoint: LazyReferenceType<PointConstraint>((() => PointConstraint) as () => never),
  constraintFixed: LazyReferenceType<FixedConstraint>((() => FixedConstraint) as () => never),
  constraintDistance: LazyReferenceType<DistanceConstraint>((() => DistanceConstraint) as () => never),
  constraintHinge: LazyReferenceType<HingeConstraint>((() => HingeConstraint) as () => never),
});

const afterConstructorCode = `
  this.world = null;
  this.constraints = [null, null, null, null];
`;

export class ConstraintPairNode extends createClass<ConstraintPairNode>({ afterConstructorCode })(
  constraintPairNodeProps
) {
  declare constraints: [Constraint | null, Constraint | null, Constraint | null, Constraint | null];

  containsStaticBody() {
    return this.bodyA!.type === BodyType.static || this.bodyB!.type === BodyType.static;
  }

  get constraint(): Constraint | null {
    return this.constraints[this.constraintType];
  }

  set constraint(value: Constraint | null) {
    if (value === null) {
      this.constraints[this.constraintType] = null;
      return;
    }
    this.constraints[this.constraintType] = null;
    this.constraints[value.type] = value;
    this.constraintType = value.type;
  }
}

const constraintPairEdgeProps = props({
  node: LazyReferenceType<ConstraintPairNode>((() => ConstraintPairNode) as () => never),
  next: LazyReferenceType<ConstraintPairEdge>((() => ConstraintPairEdge) as () => never),
  prev: LazyReferenceType<ConstraintPairEdge>((() => ConstraintPairEdge) as () => never),
});

export class ConstraintPairEdge extends createClass<ConstraintPairEdge>()(constraintPairEdgeProps) {}

export class ConstraintPairsModule {
  nodes: PoolClass<ConstraintPairNode>;
  edges: PoolClass<ConstraintPairEdge>;

  walkStack: ConstraintPairNode[];
  walkVisited: Set<ConstraintPairNode>;

  bodiesToSleep: Set<Body>;
  _sleepTimeThreshold: number;
  _allReady: boolean;

  constructor(constraintPairNodePool: PoolClass<ConstraintPairNode>, constraintPairEdgePool: PoolClass<ConstraintPairEdge>) {
    this.nodes = constraintPairNodePool;
    this.edges = constraintPairEdgePool;

    this.walkStack = [];
    this.walkVisited = new Set();

    this.bodiesToSleep = new Set();
    this._sleepTimeThreshold = 0.5;
    this._allReady = true;
  }

  _checkReadyToSleep = (neighbor: ConstraintPairNode) => {
    this.walkVisited.add(neighbor);
    const bodyA = neighbor.bodyA!;
    const bodyB = neighbor.bodyB!;

    if (bodyA.type === BodyType.dynamic) {
      this.bodiesToSleep.add(bodyA);
      if (!bodyA.isReadyToSleep(this._sleepTimeThreshold)) {
        this._allReady = false;
        return true;
      }
    }

    if (bodyB.type === BodyType.dynamic) {
      this.bodiesToSleep.add(bodyB);
      if (!bodyB.isReadyToSleep(this._sleepTimeThreshold)) {
        this._allReady = false;
        return true;
      }
    }

    if (
      !neighbor.bodyA!.isReadyToSleep(this._sleepTimeThreshold) ||
      !neighbor.bodyB!.isReadyToSleep(this._sleepTimeThreshold)
    ) {
      this._allReady = false;
      return true;
    }
    return false;
  };

  /**
   * creates a body pair. O(1)
   * @param bodyA
   * @param bodyB
   * @returns
   */
  createPair(constraint: ConstraintInterface) {
    const bodyA = constraint.bodyA!;
    const bodyB = constraint.bodyB!;

    // // if like-type, ensure bodyA has the lower index
    // if (bodyA.type === bodyB.type && bodyA.poolIndex > bodyB.poolIndex) {
    //   const temp = bodyA;
    //   bodyA = bodyB;
    //   bodyB = temp;
    // }
    // // if unlike-type, ensure bodyA is the dynamic
    // if (bodyA.type !== bodyB.type && bodyA.type !== BodyType.dynamic) {
    //   const temp = bodyA;
    //   bodyA = bodyB;
    //   bodyB = temp;
    // }

    // allocations
    const node = ConstraintPairNode.create(undefined, this.nodes);
    node.bodyA = null;
    node.bodyB = null;
    node.edgeA = null;
    node.edgeB = null;

    const edgeA = ConstraintPairEdge.create(undefined, this.edges);
    edgeA.next = null;
    edgeA.prev = null;
    edgeA.node = null;

    const edgeB = ConstraintPairEdge.create(undefined, this.edges);
    edgeB.next = null;
    edgeB.prev = null;
    edgeB.node = null;

    // wire up node
    node.bodyA = bodyA;
    node.bodyB = bodyB;
    node.edgeA = edgeA;
    node.edgeB = edgeB;

    // wire up edgeA
    edgeA.node = node;
    edgeA.prev = null;
    edgeA.next = bodyA.firstPotentialConstraintPairEdge;
    if (bodyA.firstPotentialConstraintPairEdge) {
      bodyA.firstPotentialConstraintPairEdge.prev = edgeA;
    }
    bodyA.firstPotentialConstraintPairEdge = edgeA;

    // wire up edgeB
    edgeB.node = node;
    edgeB.prev = null;
    edgeB.next = bodyB.firstPotentialConstraintPairEdge;
    if (bodyB.firstPotentialConstraintPairEdge) {
      bodyB.firstPotentialConstraintPairEdge.prev = edgeB;
    }
    bodyB.firstPotentialConstraintPairEdge = edgeB;

    constraint.constraintPairNode = node;
    node.constraint = constraint as Constraint;

    return node;
  }

  /**
   * destroys a body pair. O(k) where k is the number of pairs involving bodyA
   */
  destroyPair(constraint: ConstraintInterface) {
    const bodyA = constraint.bodyA!;
    const bodyB = constraint.bodyB!;

    let edge = bodyA.firstPotentialConstraintPairEdge;

    // walk through the edges of bodyA
    while (edge) {
      // find the node
      const node = edge.node!;
      if (node.bodyB !== bodyB) {
        edge = edge.next;
        continue;
      }

      // unlink edgeA from bodyA
      const edgeA = node.edgeA!;
      if (edgeA.prev) {
        edgeA.prev.next = edgeA.next;
      } else {
        bodyA.firstPotentialConstraintPairEdge = edgeA.next;
      }
      if (edgeA.next) {
        edgeA.next.prev = edgeA.prev;
      }

      // unlink edgeB from bodyB
      const edgeB = node.edgeB!;
      if (edgeB.prev) {
        edgeB.prev.next = edgeB.next;
      } else {
        bodyB.firstPotentialConstraintPairEdge = edgeB.next;
      }
      if (edgeB.next) {
        edgeB.next.prev = edgeB.prev;
      }

      constraint.constraintPairNode = null;
      node.constraint = null;

      // destroy the objects
      edgeA.destroy();
      edgeB.destroy();
      node.destroy();

      return true;
    }

    return false;
  }

  /**
   * destroys all pairs of involving a single body. O(k) where k is the number of pairs involving body
   */
  destroyAllPairsOfOne(body: Body) {
    let destroyed = false;

    // walk through the edges of body
    let edge = body.firstPotentialConstraintPairEdge;
    while (edge) {
      const nextEdge = edge.next as ConstraintPairEdge | null;

      const node = edge.node!;
      const edgeA = node.edgeA!;
      const edgeB = node.edgeB!;

      const otherBody = node.bodyA === body ? node.bodyB! : node.bodyA!;
      const otherEdge = node.bodyA === body ? edgeB : edgeA;

      // unlink the other edge from the other body
      if (otherEdge.prev) {
        otherEdge.prev.next = otherEdge.next;
      } else {
        otherBody.firstPotentialConstraintPairEdge = otherEdge.next;
      }
      if (otherEdge.next) {
        otherEdge.next.prev = otherEdge.prev;
      }

      node.constraint!.constraintPairNode = null;
      node.constraint!.destroy();
      node.constraint = null;

      // destroy the objects
      edgeA.destroy();
      edgeB.destroy();
      node.destroy();

      edge = nextEdge;
      destroyed = true;
    }

    body.firstPotentialConstraintPairEdge = null;

    return destroyed;
  }

  *iteratePairsOfOne(body: Body): IterableIterator<ConstraintPairNode> {
    let edge = body.firstPotentialConstraintPairEdge;
    while (edge) {
      yield edge.node!;
      edge = edge.next;
    }
  }

  *iteratePairs(): IterableIterator<ConstraintPairNode> {
    for (const node of this.nodes) {
      yield node;
    }
  }

  walk(startNode: ConstraintPairNode, onNode: (node: ConstraintPairNode) => boolean) {
    const visited = this.walkVisited;
    visited.clear();

    const stack = this.walkStack;
    stack.length = 0;
    stack.push(startNode);

    while (stack.length > 0) {
      const node = stack.pop()!;
      if (visited.has(node)) {
        continue;
      }
      visited.add(node);

      if (onNode(node)) {
        return;
      }

      const bodyA = node.bodyA!;
      const bodyB = node.bodyB!;

      for (const neighbor of this.iteratePairsOfOne(bodyA)) {
        if (!visited.has(neighbor)) {
          stack.push(neighbor);
        }
      }

      for (const neighbor of this.iteratePairsOfOne(bodyB)) {
        if (!visited.has(neighbor)) {
          stack.push(neighbor);
        }
      }
    }
  }

  sleepAllReadyBodies(sleepTimeThreshold: number) {
    this.walkVisited.clear();
    this.bodiesToSleep.clear();
    this._sleepTimeThreshold = sleepTimeThreshold;
    this._allReady = true;

    for (const node of this.nodes) {
      if (this.walkVisited.has(node)) {
        continue;
      }

      this.bodiesToSleep.clear();
      this._allReady = true;

      this.walk(node, this._checkReadyToSleep);

      if (this._allReady) {
        for (const body of this.bodiesToSleep) {
          body.sleep();
        }
      }
    }
  }
}
