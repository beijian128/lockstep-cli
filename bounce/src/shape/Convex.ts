import { createClass, ChildType, NumberType, props } from "monomorph";
import { Isometry } from "../math/Isometry";
import { Vec3 } from "../math/Vec3";
import { Face } from "../physics/manifold/Face";
import { Mat4 } from "../math/Mat4";

export interface SupportShape {
  computeSupport(out: Vec3, direction: Vec3): void;
}

export const enum SupportMode {
  ExcludeConvexRadius,
  IncludeConvexRadius,
}

export interface ConvexWithcomputeSupportShape {
  computeSupportShape(mode: SupportMode, scale: number): SupportShapeWithConvexRadius;
}

export interface SupportShapeWithConvexRadius extends SupportShape {
  getConvexRadius(): number;
}

const localDirection = /*@__PURE__*/ Vec3.create();

export class TransformedConvexObject implements SupportShape {
  transform: Isometry | null;
  convexShape: SupportShape | null;

  constructor() {
    this.transform = null;
    this.convexShape = null;
  }

  setData(transform: Isometry, convexShape: SupportShape): void {
    this.transform = transform;
    this.convexShape = convexShape;
  }

  computeSupport(out: Vec3, direction: Vec3): void {
    this.transform!.matrix.multiply3x3Transposed(localDirection, direction);
    this.convexShape!.computeSupport(out, localDirection);
    out.transformFromMat4(this.transform!.matrix);
  }
}

const transformedConvexShapeProps = props({
  transform: Isometry,
});

const direction = /*@__PURE__*/ Vec3.create();

export class TransformedConvexShape extends createClass<TransformedConvexShape>()(
  transformedConvexShapeProps
) {
  object: SupportShape | null;

  constructor() {
    super();
    this.object = null;
  }

  // Calculate the support vector for this convex shape.
  computeSupport(out: Vec3, inDirection: Vec3): void {
    this.transform.matrix.multiply3x3Transposed(direction, inDirection);
    this.object!.computeSupport(out, direction);
    out.transformByMat4(this.transform.matrix);
  }
}

const convexRadiusObjectProps = props({
  radius: 0.0,
});

export class ConvexRadiusObject extends createClass<ConvexRadiusObject>()(convexRadiusObjectProps) {
  // TODO: this is an actual reference, should this be changed?
  convexShape: SupportShape | null;

  constructor() {
    super();
    this.convexShape = null;
  }

  setData(radius: number, convexShape: SupportShape): void {
    this.radius = radius;
    this.convexShape = convexShape;
  }

  // Calculate the support vector for this convex shape.
  computeSupport(out: Vec3, inDirection: Vec3): void {
    const length = inDirection.length();
    this.convexShape!.computeSupport(out, inDirection);
    if (length > 0.0) {
      out.addScaled(inDirection, this.radius / length);
    }
  }
}

const vertex = /*@__PURE__*/ Vec3.create();

export class PolygonConvexSupport implements SupportShape {
  declare vertices: Face;

  computeSupport(out: Vec3, direction: Vec3): void {
    this.vertices.getVertex(out, 0);
    let bestDot = out.dot(direction);

    // iterate over the vertices of the face
    for (let i = 0; i < this.vertices.numVertices; i++) {
      this.vertices.getVertex(vertex, i);
      const dot = vertex.dot(direction);
      if (dot > bestDot) {
        bestDot = dot;
        out.copy(vertex);
      }
    }
  }

  computeSupportingFace(
    out: Face,
    subShapeID: number,
    direction: Vec3,
    scale: number,
    centerOfMassTransform: Mat4
  ): void {
    throw new Error("Method not implemented.");
  }
}
