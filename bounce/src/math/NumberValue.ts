import { createClass, NumberType, props } from "monomorph";

const numberValueProps = props({
  value: 0.0,
});

export class NumberValue extends createClass<NumberValue>()(numberValueProps) {
  toObject() {
    return {
      value: this.value,
    };
  }
}
