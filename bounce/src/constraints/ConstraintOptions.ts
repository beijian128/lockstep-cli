import { createClass, NumberType, props } from "monomorph";

const constraintOptionsProps = props({
  /**
   * Value used to scale the amount of position error to correct per solve iteration. Expected to be in the interval [0, 1]
   */
  positionBaumgarte: 0.8,

  /**
   * Value used to scale the amount of velocity error to correct per solve iteration. Expected to be in the interval [0, 1]
   */
  velocityBaumgarte: 1.0,

  /**
   * Value used to scale the strength of the constraint. recommend to tune in the interval of [0, 1], with 0 being no correction, 1 being full correction
   */
  strength: 1.0,
});

export class ConstraintOptions extends createClass<ConstraintOptions>()(constraintOptionsProps) {}
