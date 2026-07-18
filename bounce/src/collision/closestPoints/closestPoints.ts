import { BooleanType, createClass, ChildType, NumberType, props } from "monomorph";
import { Vec3 } from "../../math/Vec3";

const closestPointResultProps = props({
  point: Vec3,
  pointSet: 0,
});

export class ClosestPointResult extends createClass<ClosestPointResult>()(closestPointResultProps) {}

const barycentricCoordinatesResultProps = props({
  u: 0,
  v: 0,
  w: 0,
  isValid: BooleanType(false),
});

export class BarycentricCoordinatesResult extends createClass<BarycentricCoordinatesResult>()(
  barycentricCoordinatesResultProps
) {}
