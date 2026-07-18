import { InputType, WithPool } from "monomorph";
import type { World } from "../world";
import { ConstraintInterface } from "./BaseConstraint";
import { DistanceConstraint } from "./DistanceConstraint";
import { FixedConstraint } from "./FixedConstraint";
import { HingeConstraint } from "./HingeConstraint";
import { PointConstraint } from "./PointConstraint";
import { ConstraintPairsModule } from "../physics/broadphase/ConstraintPairsModule";
import type { Constraint } from "./types";

export class ConstraintSolver {
  // removeConstraintConnectedToBody: typeof ConstraintSolver.prototype._removeConstraintConnectedToBody;

  world: World;
  constraintPairs: ConstraintPairsModule;

  fixedConstraints: typeof FixedConstraint.Pool;
  pointConstraints: typeof PointConstraint.Pool;
  distanceConstraints: typeof DistanceConstraint.Pool;
  hingeConstraints: typeof HingeConstraint.Pool;

  constructor(world: World, constraintPairs: ConstraintPairsModule) {
    // this.removeConstraintConnectedToBody = this._removeConstraintConnectedToBody.bind(this);
    this.world = world;
    this.constraintPairs = constraintPairs;
    this.fixedConstraints = new FixedConstraint.Pool();
    this.pointConstraints = new PointConstraint.Pool();
    this.distanceConstraints = new DistanceConstraint.Pool();
    this.hingeConstraints = new HingeConstraint.Pool();
  }

  createFixedConstraint(params: InputType<FixedConstraint>) {
    const constraint = /*@__PURE__*/ FixedConstraint.create(params, this.fixedConstraints);
    this.constraintPairs.createPair(constraint);
    constraint.bodyA?.wakeUp();
    constraint.bodyB?.wakeUp();
    return constraint as NoInfer<WithPool<FixedConstraint>>;
  }

  createPointConstraint(params: InputType<PointConstraint>) {
    const constraint = /*@__PURE__*/ PointConstraint.create(params, this.pointConstraints);
    this.constraintPairs.createPair(constraint);
    constraint.bodyA?.wakeUp();
    constraint.bodyB?.wakeUp();
    return constraint as NoInfer<WithPool<PointConstraint>>;
  }

  createDistanceConstraint(params: InputType<DistanceConstraint>) {
    const constraint = /*@__PURE__*/ DistanceConstraint.create(params, this.distanceConstraints);
    this.constraintPairs.createPair(constraint);
    constraint.bodyA?.wakeUp();
    constraint.bodyB?.wakeUp();
    return constraint as NoInfer<WithPool<DistanceConstraint>>;
  }

  createHingeConstraint(params: InputType<HingeConstraint>) {
    const constraint = /*@__PURE__*/ HingeConstraint.create(params, this.hingeConstraints);
    this.constraintPairs.createPair(constraint);
    constraint.bodyA?.wakeUp();
    constraint.bodyB?.wakeUp();
    return constraint as NoInfer<WithPool<HingeConstraint>>;
  }

  destroyConstraint(constraint: Constraint) {
    this.constraintPairs.destroyPair(constraint);
    constraint.destroy();
  }

  *constraints(): IterableIterator<ConstraintInterface> {
    yield* this.fixedConstraints;
    yield* this.pointConstraints;
    yield* this.distanceConstraints;
    yield* this.hingeConstraints;
  }

  initVelocityConstraints(deltaTimeSeconds: number) {
    // iterate over all constraint allocations
    for (const constraint of this.constraints()) {
      if (this.world.sleepModule.isBodyPairAwake(constraint.bodyA!, constraint.bodyB!)) {
        constraint.initVelocityConstraint(deltaTimeSeconds);
      }
    }
  }

  // TODO: should we reset warm start when waking?
  warmStartConstraints(deltaTimeSeconds: number, warmStartImpulseRatio: number) {
    // iterate over all constraint allocations
    for (const constraint of this.constraints()) {
      if (this.world.sleepModule.isBodyPairAwake(constraint.bodyA!, constraint.bodyB!)) {
        constraint.warmStart(deltaTimeSeconds, warmStartImpulseRatio);
      }
    }
  }

  solveVelocityConstraintsStep(deltaTimeSeconds: number) {
    // iterate over all constraint allocations
    for (const constraint of this.constraints()) {
      if (this.world.sleepModule.isBodyPairAwake(constraint.bodyA!, constraint.bodyB!)) {
        constraint.solveVelocityConstraint(deltaTimeSeconds);
      }
    }
  }

  solvePositionConstraintsStep(deltaTimeSeconds: number): void {
    // iterate over all constraint allocations
    for (const constraint of this.constraints()) {
      if (this.world.sleepModule.isBodyPairAwake(constraint.bodyA!, constraint.bodyB!)) {
        constraint.solvePositionConstraint(deltaTimeSeconds);
      }
    }
  }

  solvePositionConstraints(deltaTimeSeconds: number): void {
    // iterate as many times as there are solver position iterations, TODO: how to handle custom iterations per constraint or at least constraint type or allocation?
    for (let i = 0; i < this.world.options.solvePositionIterations; i++) {
      this.solvePositionConstraintsStep(deltaTimeSeconds);
    }
  }
}
