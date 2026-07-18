import { WithPool } from "monomorph";
import { Vec3 } from "../math/Vec3";
import { TriangleMeshBvhTree, TriangleMeshBvhNode } from "../physics/broadphase/TriangleMeshBvhTree";
import { Triangle } from "../shape/Triangle";
import { TriangleMesh, updateShape } from "../shape/TriangleMesh";
import { ConvexHullBuilder } from "./ConvexHullBuilder";

export interface BuildTriangleMeshParams {
  vertexPositions: Float32Array;
  faceIndices: Uint32Array;
  /**
   * If true, forces the creation of a convex hull for the triangle mesh to estimate properties
   * like volume and inertia tensor. The hull is only used for dynamic bodies, so if the trimesh is
   * only intended for static bodies, this can be set to true to save computation time.
   * Also this allows for building trimeshes with more than 1k verts (default convex hull limit)
   */
  forceCreateConvexHull?: boolean;
}

export class TriangleMeshBuilder {
  convexHullBuilder: ConvexHullBuilder;

  constructor() {
    this.convexHullBuilder = new ConvexHullBuilder();
  }

  build(
    params: BuildTriangleMeshParams,
    triangleMeshPool?: typeof TriangleMesh.Pool,
    bvhNodePool?: typeof TriangleMeshBvhNode.Pool,
    bvhTreePool?: typeof TriangleMeshBvhTree.Pool,
    vertexPositionPool?: typeof Vec3.Pool,
    faceIndexPool?: typeof Vec3.Pool,
    trianglePool?: typeof Triangle.Pool
  ) {
    const vertexPositions = vertexPositionPool || new Vec3.Pool(params.vertexPositions.length / 3);
    const faceIndices = faceIndexPool || new Vec3.Pool(params.faceIndices.length / 3);
    const triangles = trianglePool || new Triangle.Pool(params.faceIndices.length / 3);
    const mesh = TriangleMesh.create({
      vertexPositions: { pool: vertexPositions },
      faceIndices: { pool: faceIndices },
      triangles: { pool: triangles },
    }, triangleMeshPool);

    for (let i = 0; i < params.vertexPositions.length; i += 3) {
      mesh.vertexPositions.create(
        {
          x: params.vertexPositions[i + 0],
          y: params.vertexPositions[i + 1],
          z: params.vertexPositions[i + 2],
        },
      );
    }

    for (let i = 0; i < params.faceIndices.length; i += 3) {
      mesh.faceIndices.create(
        {
          x: params.faceIndices[i + 0],
          y: params.faceIndices[i + 1],
          z: params.faceIndices[i + 2],
        },
      );
    }

    let subShapeId = 0;
    for (const face of mesh.faceIndices!) {
      const triangle = mesh.triangles.create(
        {
          a: mesh.vertexPositions.getAtIndex(face.x)!,
          b: mesh.vertexPositions.getAtIndex(face.y)!,
          c: mesh.vertexPositions.getAtIndex(face.z)!,
        },
      );
      triangle.computeLocalBounds(triangle.computedBounds);
      triangle.computeNormal(triangle.normal);
      triangle.subShapeId = subShapeId++;
      triangle.activeEdges = 0b111;
    }

    updateShape(mesh);

    const nodes = bvhNodePool || new TriangleMeshBvhNode.Pool();
    bvhTreePool = bvhTreePool || new TriangleMeshBvhTree.Pool();
    mesh.bvh = TriangleMeshBvhTree.create({
      nodes: { pool: nodes },
    }, bvhTreePool);

    mesh.bvh.build(mesh, triangles);

    if (params.forceCreateConvexHull) {
      const hull = this.convexHullBuilder.buildFromPoints(params.vertexPositions, 0.0, 1e-3, Infinity, Infinity);
      mesh.computedVolume = hull.computedVolume;
      mesh.inertia.copy(hull.inertia);
    }

    return mesh as NoInfer<WithPool<TriangleMesh>>;
  }
}
