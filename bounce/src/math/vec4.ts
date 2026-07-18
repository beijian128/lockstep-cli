import { createClass, NumberType, props } from "monomorph";

const vec4Props = props({
  x: 0,
  y: 0,
  z: 0,
  w: 0,
});

export class Vec4 extends createClass<Vec4>()(vec4Props) {}
