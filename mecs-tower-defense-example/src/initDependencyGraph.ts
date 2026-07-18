import { Graph, Node } from 'async-dependency-graph';
import cameraControlsSystem from './systems/cameraControls';
import createInstancedMeshes from './init/createInstancedMeshes';
import createProceduralGeometry from './init/createProceduralGeometry';
import createSky from './init/createSky';
import createStartGameEntities from './init/createStartGameEntities';
import createWaterMesh from './init/createWaterMesh';
import fetchGltf from './init/fetchGltf';
import fetchWaterNormalsTexture from './init/fetchWaterNormalsTexture';
import readDataFromGltf from './init/readDataFromGltf';
import readHeightMapFromGltf from './init/readHeightMapFromGltf';
import readWaypointPositionsFromGltf from './init/readWaypointPositionsFromGltf';
import renderSystem from './systems/render';


const initDependencyGraph = new Graph();

initDependencyGraph.addNode(new Node('initRenderer', renderSystem.initAsync));
initDependencyGraph.addNode(new Node('fetchGltf', fetchGltf));
initDependencyGraph.addNode(new Node('fetchWaterNormalsTexture', fetchWaterNormalsTexture));

initDependencyGraph.addNode(new Node('createProceduralGeometry', createProceduralGeometry));
initDependencyGraph.addDependency('createProceduralGeometry', 'initRenderer');

initDependencyGraph.addNode(new Node('createCameraControls', cameraControlsSystem.initAsync));
initDependencyGraph.addDependency('createCameraControls', 'initRenderer');

initDependencyGraph.addNode(new Node('createSky', createSky));
initDependencyGraph.addDependency('createSky', 'initRenderer');

initDependencyGraph.addNode(new Node('readDataFromGltf', readDataFromGltf));
initDependencyGraph.addDependency('readDataFromGltf', 'fetchGltf');

initDependencyGraph.addNode(new Node('readWaypointPositionsFromGltf', readWaypointPositionsFromGltf));
initDependencyGraph.addDependency('readWaypointPositionsFromGltf', 'fetchGltf');

initDependencyGraph.addNode(new Node('readHeightMapFromGltf', readHeightMapFromGltf));
initDependencyGraph.addDependency('readHeightMapFromGltf', 'fetchGltf');

initDependencyGraph.addNode(new Node('createInstancedMeshes', createInstancedMeshes));
initDependencyGraph.addDependency('createInstancedMeshes', 'readDataFromGltf');
initDependencyGraph.addDependency('createInstancedMeshes', 'createProceduralGeometry');

initDependencyGraph.addNode(new Node('createWaterMesh', createWaterMesh));
initDependencyGraph.addDependency('createWaterMesh', 'fetchWaterNormalsTexture');

initDependencyGraph.addNode(new Node('createStartGameEntities', createStartGameEntities));
initDependencyGraph.addDependency('createStartGameEntities', 'createInstancedMeshes');
initDependencyGraph.addDependency('createStartGameEntities', 'readWaypointPositionsFromGltf');
initDependencyGraph.addDependency('createStartGameEntities', 'readHeightMapFromGltf');

export default initDependencyGraph;
