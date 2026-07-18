import {
  createClass,
  NumberType,
  PropertyDefinition,
  ReferenceType,
  props,
} from "monomorph";
import { Shape, ShapeType } from "./Shape";
import { Sphere } from "./Sphere";
import { Box } from "./Box";
import { BasicTransform } from "../math/BasicTransform";
import ConvexHull from "./ConvexHull";
import { Cylinder } from "./Cylinder";
import { Capsule } from "./Capsule";

const transformedShapeProps = props({
  shapeType: NumberType(ShapeType.box) as PropertyDefinition<ShapeType, true>,
  // we need to do "as 'shape' ..." otherwise they are just 'string' and not the actual specific keys
  ['shape' + ShapeType.box as 'shape0']: ReferenceType(Box, undefined, true),
  ['shape' + ShapeType.capsule as 'shape1']: ReferenceType(Capsule, undefined, true),
  // compoundShape not supported
  ['shape' + ShapeType.convexHull as 'shape3']: ReferenceType(ConvexHull, undefined, true),
  ['shape' + ShapeType.cylinder as 'shape4']: ReferenceType(Cylinder, undefined, true),
  // heightMap not supported
  ['shape' + ShapeType.sphere as 'shape6']: ReferenceType(Sphere, undefined, true),
  // triangleMesh not supported
  transform: BasicTransform,
});

const afterConstructorCode = `
  this.world = null;
`;

export class TransformedShape extends createClass<TransformedShape>({ afterConstructorCode })(transformedShapeProps) {
  get shape(): Shape | null {
    return this['shape' + this.shapeType as keyof typeof this] as Shape | null;
  }

  set shape(value: Shape) {
    (this['shape' + this.shapeType as keyof typeof this] as (Shape | null)) = null;
    (this['shape' + value.type as keyof typeof this] as (Shape | null)) = value;
    this.shapeType = value.type;
    // this.computeMassProperties();
    // computeCenterOfMassPosition(this.computedCenterOfMassPosition, this);
    // this.computeWorldBounds(this.computedBounds);
  }
}
