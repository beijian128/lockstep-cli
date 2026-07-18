import { Vec3 } from "../../../math/Vec3";
import { Face } from "../../../physics/manifold/Face";

const edge = /*@__PURE__*/ Vec3.create();
const edgeNormal = /*@__PURE__*/ Vec3.create();
const polygonNormal = /*@__PURE__*/ Vec3.create();
const vertex0 = /*@__PURE__*/ Vec3.create();
const vertex1 = /*@__PURE__*/ Vec3.create();
const vertex2 = /*@__PURE__*/ Vec3.create();
const vector01 = /*@__PURE__*/ Vec3.create();
const vector02 = /*@__PURE__*/ Vec3.create();
const edge10 = /*@__PURE__*/ Vec3.create();
const edge20 = /*@__PURE__*/ Vec3.create();
const v1 = /*@__PURE__*/ Vec3.create();
const v2 = /*@__PURE__*/ Vec3.create();
const v12 = /*@__PURE__*/ Vec3.create();
const e1 = /*@__PURE__*/ Vec3.create();
const vecE1ToEdgeVertex1 = /*@__PURE__*/ Vec3.create();
const e2 = /*@__PURE__*/ Vec3.create();
const vecE2ToEdgeVertex1 = /*@__PURE__*/ Vec3.create();
const e12 = /*@__PURE__*/ Vec3.create();
const clippedPoint = /*@__PURE__*/ Vec3.create();
const v1ToClippedPoint = /*@__PURE__*/ Vec3.create();

export function clipPolyVsEdge(
  out: Face,
  inPolygonToClip: Face,
  inEdgeVertex1: Vec3,
  inEdgeVertex2: Vec3,
  inClippingEdgeNormal: Vec3
): void {
  // #v-ifdef DEV
  // assert that face to clip is a polygon (3 or more vertices)
  if (inPolygonToClip.numVertices < 3) {
    throw new Error("ContactManifoldModule.clipFaceAgainstEdge: faceToClip must have 3 or more vertices");
  }
  // #v-endif

  // #v-ifdef DEV
  // assert that out face is empty
  if (out.numVertices > 0) {
    throw new Error("ContactManifoldModule.clipFaceAgainstEdge: out face must be empty");
  }
  // #v-endif

  // Get normal that is perpendicular to the edge and the clipping edge normal

  edge.subtractVectors(inEdgeVertex2, inEdgeVertex1);

  edgeNormal.crossVectors(inClippingEdgeNormal, edge);

  // Project vertices of edge on inPolygonToClip

  // get polygon normal

  inPolygonToClip.getVertex(vertex0, 0);

  inPolygonToClip.getVertex(vertex1, 1);

  inPolygonToClip.getVertex(vertex2, 2);

  vector01.subtractVectors(vertex1, vertex0);

  vector02.subtractVectors(vertex2, vertex0);

  polygonNormal.crossVectors(vector01, vector02);

  const polygonNormalLenSquared = polygonNormal.squaredLength();

  edge10.subtractVectors(vertex0, inEdgeVertex1);

  edge20.subtractVectors(vertex0, inEdgeVertex2);

  v1.addScaledToVector(inEdgeVertex1, polygonNormal, polygonNormal.dot(edge10) / polygonNormalLenSquared);

  v2.addScaledToVector(inEdgeVertex2, polygonNormal, polygonNormal.dot(edge20) / polygonNormalLenSquared);

  v12.subtractVectors(v2, v1);

  const v12LenSquared = v12.squaredLength();

  // Determine state of last point

  inPolygonToClip.getVertex(e1, inPolygonToClip.numVertices - 1);

  vecE1ToEdgeVertex1.subtractVectors(inEdgeVertex1, e1);

  let prevNum = vecE1ToEdgeVertex1.dot(edgeNormal);
  let prevInside = prevNum < 0;

  // Loop through all vertices

  for (let j = 0; j < inPolygonToClip.numVertices; j++) {
    // Check if second point is inside
    inPolygonToClip.getVertex(e2, j);

    vecE2ToEdgeVertex1.subtractVectors(inEdgeVertex1, e2);

    const num = vecE2ToEdgeVertex1.dot(edgeNormal);
    const curInside = num < 0;

    // In -> Out or Out -> In: Add point on clipping plane
    if (curInside !== prevInside) {
      // Solve: (X - inPlaneOrigin) . inPlaneNormal = 0 and X = e1 + t * (e2 - e1) for X

      e12.subtractVectors(e2, e1);

      const denom = e12.dot(edgeNormal);

      clippedPoint.addScaledToVector(e1, e12, prevNum / denom);

      // Project point on line segment v1, v2 so see if it falls outside if the edge

      v1ToClippedPoint.subtractVectors(clippedPoint, v1);

      const projection = v1ToClippedPoint.dot(v12);
      if (projection < 0) {
        out.pushVertex(v1);
      } else if (projection > v12LenSquared) {
        out.pushVertex(v2);
      } else {
        out.pushVertex(clippedPoint);
      }
    }

    // Update previous state
    prevNum = num;
    prevInside = curInside;
    e1.copy(e2);
  }
}
