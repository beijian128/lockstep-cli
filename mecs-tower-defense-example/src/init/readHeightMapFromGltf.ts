import { Aabb, Shape, Vec3 } from '@perplexdotgg/bounce';
import { GLTF } from 'three/examples/jsm/Addons.js';
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, type Points } from 'three/webgpu';
import initDependencyGraph from '../initDependencyGraph';
import { physicsWorld } from '../systems/physics';
import { scene } from '../systems/render';
import { geometryMap } from './createProceduralGeometry';

// important note: this expects the points to be already sorted by the x axis then the z axis
// see the HeightMap object in blender (geometry nodes) to see how that was done
function gltfPointsToHeightMap(pointsMesh: Points) {
  const bounds = Aabb.create();
  const point = Vec3.create();
  const extents = Vec3.create(); // the size of the bounds

  const geometry = pointsMesh.geometry;

  geometry.rotateY(Math.PI/2);

  const positions = geometry.getAttribute('position');

  // validation check
  const count = Math.round(Math.sqrt(positions.count));

  // extra checks in dev
  // #v-ifdef DEV
  if ((count * count) !== positions.count) {
    throw new Error('Height map points count is not a perfect square, instead found ' + positions.count + ' points.');
  }

  const dimension = Math.round(Math.log2(count - 1));

  if ((Math.pow(2, dimension) + 1) !== count) {
    throw new Error('Height map points count is not of the form (2^n + 1). E.g. expected 33x33, 65x65, 129x129, etc. Instead found ' + count + 'x' + count + ' points.');
  }
  // #v-endif

  const vertexCount = { width: count, depth: count };

  const heights = new Float32Array(positions.count).fill(0);

  for (let i = 0; i < positions.count; i++) {
    point.x = positions.getX(i);
    point.y = positions.getY(i);
    point.z = positions.getZ(i);

    bounds.expandToPoint(point);
  }

  bounds.computeExtents(extents);

  for (let i = 0; i < positions.count; i++) {
    heights[i] = (positions.getY(i) - bounds.min.y) / extents.y;
  }

  return physicsWorld.createHeightMap(vertexCount, extents, heights);
}

function gltfMeshToConvexHull(mesh: Mesh) {
  return physicsWorld.createConvexHull(new Float32Array(mesh.geometry.getAttribute("position").array), 0.01, 200);
}

export const shapesFromGltf: Record<string, Shape> = {};

export default async function readHeightMapFromGltf() {
  const gltf: GLTF = await initDependencyGraph.getNode('fetchGltf')!.awaitData();

  gltf.scene.traverse((child) => {

    if (child.name === 'HeightMap') {

      // this heightmap is quite bumpy, so we add a lot of padding
      shapesFromGltf.HeightMap = gltfPointsToHeightMap(child as Points);

      // const [vertices, normals] = shapesFromGltf.HeightMap.createTriangulatedVerticesAndNormalsArray();
      // const terrainDebugGeometry = new BufferGeometry();
      // terrainDebugGeometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
      // terrainDebugGeometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
      // geometryMap.set('terrainDebug', terrainDebugGeometry);

      // const mesh = new Mesh(terrainDebugGeometry, new MeshBasicNodeMaterial({ color: 0x00ff00, wireframe: true, depthTest: true }));
      // mesh.position.y = -26.02;
      // mesh.renderOrder = 9999;
      // scene.add(mesh);

    } else if (child.name === 'OrangeHull') {

      shapesFromGltf.OrangeHull = gltfMeshToConvexHull(child as Mesh);

    }

  });

  return shapesFromGltf;
}
