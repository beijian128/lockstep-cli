import { Vec3 } from "../../../math/Vec3";
import { Face } from "../Face";
import { clipPolyVsPlane } from "./clipPolyVsPlane";

const clipE1 = /*@__PURE__*/ Vec3.create();
const clipE2 = /*@__PURE__*/ Vec3.create();
const clipE1ToE2 = /*@__PURE__*/ Vec3.create();
const clipNormal = /*@__PURE__*/ Vec3.create();

const tempFace0 = /*@__PURE__*/ Face.create({
  numVertices: 0,
  buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
});

const tempFace1 = /*@__PURE__*/ Face.create({
  numVertices: 0,
  buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
});

export function clipPolyVsPoly(
  out: Face,
  inPolygonToClip: Face,
  inClippingPolygon: Face,
  inClippingPolygonNormal: Vec3
) {
  // #v-ifdef DEV
  // assert that face to clip is a polygon (3 or more vertices)
  if (inPolygonToClip.numVertices < 3) {
    throw new Error("ContactManifoldModule.clipPolyVsPoly: faceToClip must have 3 or more vertices");
  }

  // #v-endif
  // #v-ifdef DEV
  // assert that clipping polygon is a polygon (3 or more vertices)
  if (inClippingPolygon.numVertices < 3) {
    throw new Error("ContactManifoldModule.clipPolyVsPoly: clippingPolygon must have 3 or more vertices");
  }
  // #v-endif

  tempFace0.clear();
  tempFace1.clear();
  const tmpVertices = [tempFace0, tempFace1];
  let tmpVerticesIdx = 0;

  for (let i = 0; i < inClippingPolygon.numVertices; i++) {
    // get edge to clip against

    inClippingPolygon.getVertex(clipE1, i);

    inClippingPolygon.getVertex(clipE2, (i + 1) % inClippingPolygon.numVertices);

    clipE1ToE2.subtractVectors(clipE2, clipE1);

    clipNormal.crossVectors(inClippingPolygonNormal, clipE1ToE2); // pointing inward to the clipping polygon

    // get source and target polygon
    const sourcePolygon = i === 0 ? inPolygonToClip : tmpVertices[tmpVerticesIdx];
    tmpVerticesIdx ^= 1;

    const targetPolygon = i === inClippingPolygon.numVertices - 1 ? out : tmpVertices[tmpVerticesIdx];
    targetPolygon.clear();

    // clip against the edge
    clipPolyVsPlane(targetPolygon, sourcePolygon, clipE1, clipNormal);

    // break out if no polygon left
    if (targetPolygon.numVertices < 3) {
      out.clear();
      break;
    }
  }
}
