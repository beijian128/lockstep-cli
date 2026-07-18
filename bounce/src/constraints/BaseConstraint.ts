import {
  BooleanType,
  LazyReferenceType,
  NumberType,
  PropertyDefinition,
  PropertyDefinitionReference,
  props,
} from "monomorph";
// unless we use require for these files, this file (BaseConstraint.ts) will be included after it is needed in the final build
import type { Body } from "../physics/Body";
import type { ConstraintPairNode } from "../physics/broadphase/ConstraintPairsModule";

export const enum ReferenceFrame {
  local,
  world,
}

export const enum ConstraintType {
  pointConstraint,
  fixedConstraint,
  distanceConstraint,
  hingeConstraint,
}

export const baseConstraintProps = props({
  // unless we use require here, this file will be imported after it is needed
  bodyA: LazyReferenceType<Body>((() => require('../physics/Body').Body) as () => never),
  bodyB: LazyReferenceType<Body>((() => require('../physics/Body').Body) as () => never),
  constraintPairNode: LazyReferenceType<ConstraintPairNode>((() => require('../physics/broadphase/ConstraintPairsModule').ConstraintPairNode) as () => never),
  referenceFrame: NumberType(ReferenceFrame.local) as PropertyDefinition<ReferenceFrame, true>,
  isEnabled: BooleanType(true),
});

export interface ConstraintInterface {
  type: ConstraintType;
  bodyA: Body | null;
  bodyB: Body | null;
  constraintPairNode: ConstraintPairNode | null;
  referenceFrame: ReferenceFrame;
  isEnabled: boolean;

  deactivate(): void;
  initVelocityConstraint(deltaTimeSeconds: number): void;
  warmStart(deltaTimeSeconds: number, warmStartImpulseRatio: number): void;
  solveVelocityConstraint(deltaTimeSeconds: number): void;
  solvePositionConstraint(deltaTimeSeconds: number): void;
  setComponentData(): void;
}
