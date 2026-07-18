// activeEdges (uint8bit): 0 = edge AB active, bit 1 = edge BC active, bit 2 = edge CA active

import { degreesToRadians } from "../math/scalarHelpers";
import { Vec3 } from "../math/Vec3";
import { BarycentricCoordinatesResult } from "./closestPoints/closestPoints";
import { computeBarycentricCoordinates3d } from "./closestPoints/computeBarycentricCoordinates3d";

const cos1degree = Math.cos(degreesToRadians(1));
const cos179degrees = Math.cos(degreesToRadians(179));
const epsilon = 1e-4;
const oneMinusEpsilon = 1 - epsilon;

const result = /*@__PURE__*/ BarycentricCoordinatesResult.create();
const crossNormal1Normal2 = /*@__PURE__*/ Vec3.create();
const pa = /*@__PURE__*/ Vec3.create();
const pb = /*@__PURE__*/ Vec3.create();
const pc = /*@__PURE__*/ Vec3.create();

export function isEdgeActive(
  inNormal1: Vec3,
  inNormal2: Vec3,
  inEdgeDirection: Vec3,
  inCosThresholdAngle: number
): boolean {
  // If normals are opposite the edges are active (the triangles are back to back)
  const cosAngleBetweenNormals = inNormal1.dot(inNormal2);

  // case: triangles are back to back -> edge is active
  if (cosAngleBetweenNormals < cos179degrees) {
    return true;
  }

  crossNormal1Normal2.crossVectors(inNormal1, inNormal2);

  // case: concave edge -> edge is inactive
  if (crossNormal1Normal2.dot(inEdgeDirection) < 0) {
    return false;
  }

  // case: convex edge -> edge is active when angle between normals is bigger than threshold
  return cosAngleBetweenNormals < inCosThresholdAngle;
}

export function fixNormal(
  out: Vec3,
  inV0: Vec3,
  inV1: Vec3,
  inV2: Vec3,
  inTriangleNormal: Vec3,
  inActiveEdges: number,
  inPoint: Vec3,
  inNormal: Vec3,
  inMovementDirection: Vec3
): void {
  // #v-ifdef DEV
  // TODO: assert that not all edges are active, else we already have the correct normal
  if (inActiveEdges === 0b111) {
    throw new Error("All edges are active, no need to fix normal");
  }
  // #v-endif

  // If inNormal would affect movement less than inTriangleNormal use inNormal
  // This is done since it is really hard to make a distinction between sliding over a horizontal triangulated grid and hitting an edge (in this case you want to use the triangle normal)
  // and sliding over a triangulated grid and grazing a vertical triangle with an inactive edge (in this case using the triangle normal will cause the object to bounce back so we want to use the calculated normal).
  // To solve this we take a movement hint to give an indication of what direction our object is moving. If the edge normal results in less motion difference than the triangle normal we use the edge normal.
  const normal_length = inNormal.length();
  const triangle_normal_length = inTriangleNormal.length();
  if (
    inMovementDirection.dot(inNormal) * triangle_normal_length <
    inMovementDirection.dot(inTriangleNormal) * normal_length
  ) {
    out.copy(inNormal);
    return;
  }

  // Check: None of the edges are active, we need to use the triangle normal
  if (inActiveEdges === 0) {
    out.copy(inTriangleNormal);
    return;
  }

  // Some edges are active.
  // If normal is parallel to the triangle normal we don't need to check the active edges.
  if (inTriangleNormal.dot(inNormal) > cos1degree * normal_length * triangle_normal_length) {
    out.copy(inNormal);
    return;
  }

  let collidingEdge: number;

  // Test where the contact point is in the triangle
  result.u;
  result.v;
  result.w;

  pa.subtractVectors(inV0, inPoint);
  pb.subtractVectors(inV1, inPoint);
  pc.subtractVectors(inV2, inPoint);

  computeBarycentricCoordinates3d(result, pa, pb, pc);

  // Colliding with v0, edge 0 or 2 needs to be active
  if (result.u > oneMinusEpsilon) {
    collidingEdge = 0b101;
  }

  // Colliding with v1, edge 0 or 1 needs to be active
  else if (result.v > oneMinusEpsilon) {
    collidingEdge = 0b011;
  }

  // Colliding with v2, edge 1 or 2 needs to be active
  else if (result.w > oneMinusEpsilon) {
    collidingEdge = 0b110;
  }

  // Colliding with edge v1, v2, edge 1 needs to be active
  else if (result.u < epsilon) {
    collidingEdge = 0b010;
  }

  // Colliding with edge v0, v2, edge 2 needs to be active
  else if (result.v < epsilon) {
    collidingEdge = 0b100;
  }

  // Colliding with edge v0, v1, edge 0 needs to be active
  else if (result.w < epsilon) {
    collidingEdge = 0b001;
  }

  // Interior hit
  else {
    out.copy(inTriangleNormal);
    return;
  }

  // If this edge is active, use the provided normal
  if ((inActiveEdges & collidingEdge) !== 0) {
    out.copy(inNormal);
    return;
  }

  // if this edge is not active, use the triangle normal
  out.copy(inTriangleNormal);
}
