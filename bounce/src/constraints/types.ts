import { DistanceConstraint } from "./DistanceConstraint";
import { FixedConstraint } from "./FixedConstraint";
import { HingeConstraint } from "./HingeConstraint";
import { PointConstraint } from "./PointConstraint";

export type Constraint = PointConstraint | DistanceConstraint | FixedConstraint | HingeConstraint;
