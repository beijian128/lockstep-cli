import { Vec3 } from "../../../math/Vec3";
import { Face } from "../Face";

const e1 = /*@__PURE__*/ Vec3.create();
const e1ToPlaneOrigin = /*@__PURE__*/ Vec3.create();
const e2 = /*@__PURE__*/ Vec3.create();
const e2ToPlaneOrigin = /*@__PURE__*/ Vec3.create();
const e12 = /*@__PURE__*/ Vec3.create();
const clippedPoint = /*@__PURE__*/ Vec3.create();

export function clipPolyVsPlane(out: Face, inPolygonToClip: Face, inPlaneOrigin: Vec3, inPlaneNormal: Vec3) {
  // #v-ifdef DEV
  // assert that face to clip is a polygon (3 or more vertices)
  if (inPolygonToClip.numVertices < 3) {
    throw new Error("ContactManifoldModule.clipPolyVsPlane: faceToClip must have 3 or more vertices");
  }
  // #v-endif

  // #v-ifdef DEV
  // assert that out face is empty
  if (out.numVertices > 0) {
    throw new Error("ContactManifoldModule.clipPolyVsPlane: out face must be empty");
  }
  // #v-endif

  // determine state of last point

  inPolygonToClip.getVertex(e1, inPolygonToClip.numVertices - 1);

  e1ToPlaneOrigin.subtractVectors(inPlaneOrigin, e1);

  let prevNum = e1ToPlaneOrigin.dot(inPlaneNormal);
  let prevInside = prevNum < 0;

  // loop through all vertices

  for (let j = 0; j < inPolygonToClip.numVertices; j++) {
    // check if second point is inside
    inPolygonToClip.getVertex(e2, j);

    e2ToPlaneOrigin.subtractVectors(inPlaneOrigin, e2);

    const num = e2ToPlaneOrigin.dot(inPlaneNormal);
    let curInside = num < 0;

    // in -> out or out -> in: add point on clipping plane
    if (curInside !== prevInside) {
      // Solve: (X - inPlaneOrigin) . inPlaneNormal = 0 and X = e1 + t * (e2 - e1) for X

      e12.subtractVectors(e2, e1);

      const denom = e12.dot(inPlaneNormal);

      if (denom !== 0) {
        clippedPoint.addScaledToVector(e1, e12, prevNum / denom);
        out.pushVertex(clippedPoint);
      } else {
        // Edge is parallel to plane, treat point as if it were on the same side as the last point
        curInside = prevInside;
      }
    }

    // Point is inside, so we keep it
    if (curInside) {
      out.pushVertex(e2);
    }

    // Update previous state
    prevNum = num;
    prevInside = curInside;
    e1.copy(e2);
  }
}
