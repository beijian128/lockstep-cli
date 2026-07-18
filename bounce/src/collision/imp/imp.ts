import { createClass, ChildType, NumberType, PropertyDefinition, props } from "monomorph";
import { Vec3 } from "../../math/Vec3";

export const enum ImpStatus {
  OK,
  Failed,
  FailedNoIntersect,
  DirectedPenetrationFailed,
  IterationLimit,
}

const impResultProps = props({
  status: NumberType(ImpStatus.Failed) as PropertyDefinition<ImpStatus, true>,
  minimum_penetration: 0.0,
  penetration_direction: Vec3,
  worldContactPointA: Vec3,
  worldContactPointB: Vec3,
});

export class ImpResult extends createClass<ImpResult>()(impResultProps) {}
