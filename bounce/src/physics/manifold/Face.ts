import { createClass, LazyReferenceListType, MonomorphInstance, NumberType, PropertyDefinitionReferenceList, ReferenceListType, props } from "monomorph";
import { Vec3 } from "../../math/Vec3";
import { Mat4 } from "../../math/Mat4";
import { Triangle } from "../../shape/Triangle";

const faceProps = props({
  numVertices: 0,
  buffer: LazyReferenceListType(() => Vec3),
});

const triangle = /*@__PURE__*/ Triangle.create();
const tempVertex = /*@__PURE__*/ Vec3.create();

export class Face extends createClass<Face>()(faceProps) {
  clear(): void {
    this.numVertices = 0;
  }

  isEmpty(): boolean {
    return this.numVertices === 0;
  }

  isFull(): boolean {
    return this.numVertices === this.buffer!.maxLength;
  }

  getVertex(out: Vec3, index: number): void {
    // #v-ifdef DEV
    // assert that index is within bounds
    if (index < 0 || index >= this.buffer!.maxLength) {
      throw new Error("index out of bounds");
    }
    // #v-endif

    out.copy(this.buffer!.getAtIndex(index)!);
  }

  pushVertex(value: Vec3): void {
    if (this.numVertices >= this.buffer!.maxLength) {
      throw new Error("Face is full");
    }

    this.buffer!.getAtIndex(this.numVertices)!.copy(value);
    this.numVertices++;
  }

  pushVertexValues(x: number, y: number, z: number): void {
    if (this.numVertices >= this.buffer!.maxLength) {
      throw new Error("Face is full");
    }

    const vertex = this.buffer!.getAtIndex(this.numVertices)!;
    vertex.x = x;
    vertex.y = y;
    vertex.z = z;
    this.numVertices++;
  }

  transform(isometry: Mat4): void {
    for (let i = 0; i < this.numVertices; i++) {
      this.buffer!.getAtIndex(i)!.transformByMat4(isometry);
    }
  }

  getCentroid(out: Vec3): void {
    out.zero();
    for (let i = 0; i < this.numVertices; i++) {
      out.addVector(this.buffer!.getAtIndex(i)!);
    }
    out.scale(1 / this.numVertices);
  }

  getNormal(out: Vec3): void {
    switch (this.numVertices) {
      case 0:
      case 1:
      case 2: {
        out.zero();
        break;
      }

      default: {
        triangle.a.copy(this.buffer!.getAtIndex(0)!);
        triangle.b.copy(this.buffer!.getAtIndex(1)!);
        triangle.c.copy(this.buffer!.getAtIndex(2)!);
        triangle.computeNormal(out);
      }
    }
  }

  translate(translation: Vec3): void {
    for (let i = 0; i < this.numVertices; i++) {
      this.buffer!.getAtIndex(i)!.addVector(translation);
    }
  }

  swap(other: Face): void {
    if (this.numVertices !== other.numVertices) {
      throw new Error("Cannot swap faces of different sizes");
    }

    for (let i = 0; i < this.numVertices; i++) {
      tempVertex.copy(this.buffer!.getAtIndex(i)!);
      this.buffer!.getAtIndex(i)!.copy(other.buffer!.getAtIndex(i)!);
      other.buffer!.getAtIndex(i)!.copy(tempVertex);
    }
  }
}

const oldCreate = Face.create;
Face.create = function () {
  const face = oldCreate.apply(this, arguments as any);
  if (isFinite(face.buffer.maxLength)) {
    for (let i = 0; i < face.buffer.maxLength; i++) {
      face.buffer.create();
    }
  }
  return face;
};
