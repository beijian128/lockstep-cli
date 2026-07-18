import { createClass, ChildType, NumberType, props } from "monomorph";
import { Spring, SpringMode } from "./Spring";

export const enum MotorMode {
  Off,
  Position,
  Velocity,
}

const motorProps = props({
  spring: ChildType(Spring, { mode: SpringMode.UseFrequency, damping: 1.0, frequency: 2.0, stiffness: 2.0 }),
  minForce: NumberType(-Infinity),
  maxForce: NumberType(+Infinity),
  minTorque: NumberType(-Infinity),
  maxTorque: NumberType(+Infinity),
  mode: NumberType(MotorMode.Off),
});

export class Motor extends createClass<Motor>()(motorProps) {
  isValid(): boolean {
    return this.spring.isValid() && this.minForce <= this.maxForce && this.minTorque <= this.maxTorque;
  }
}
