import CharacterController from '@perplexdotgg/bounce-character-controller';
import { Body, Box, CoefficientFunctionType, NoneFlag, TriangleMesh, World } from '@perplexdotgg/bounce';
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  DirectionalLight,
  LoadingManager,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { DRACOLoader, GLTF, GLTFLoader } from 'three/examples/jsm/Addons.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { resizeRendererToDisplaySize } from './helpers/responsiveness';
import modelsPath from './assets/models.glb?url';
import './style.css';
import decayTo from './helpers/decayTo';

const isDev = !!import.meta.env.DEV;

let canvas: HTMLElement;
let renderer: WebGLRenderer;
let scene: Scene;
let loadingManager: LoadingManager;
let gltfLoader: GLTFLoader;
let ambientLight: AmbientLight;
let directionalLight: DirectionalLight;
let camera: PerspectiveCamera;
let pixelRatio = Math.min(window.devicePixelRatio, 1);
let groundMesh: Mesh;
let groundBody: Body;

let characterBody: Body;
let characterMesh: Mesh;

const ballMeshes: Mesh[] = [];
// just to make it easier to see rotation
const ballWireframeMeshes: Mesh[] = [];
const ballBodies: Body[] = [];

let tableBody: Body;
let tableMesh: Mesh;

let suzanneShape: TriangleMesh;
let suzanneBody: Body;
let suzanneMesh: Mesh;


const assetPath = isDev ? './src/assets/' : './assets/';

let isLoaded = false;



const physicsWorld = new World();

const ballShape = physicsWorld.createSphere({ radius: 0.11 });
const groundShape = physicsWorld.createBox({ width: 15, height: 1, depth: 15, convexRadius: 0.01 });
const tableTopShape = physicsWorld.createBox({ width: 2, height: 0.2, depth: 1, convexRadius: 0.01 });
const tableLegShape = physicsWorld.createBox({ width: 0.1, height: 0.6, depth: 0.1, convexRadius: 0.01 });
const tableShape = physicsWorld.createCompoundShape([
  {
    shape: tableTopShape,
    transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
  },
  {
    shape: tableLegShape,
    transform: { position: { x: 0 - tableTopShape.width / 2 + tableLegShape.width / 2, y: -tableTopShape.height / 2 - tableLegShape.height / 2, z: 0 - tableTopShape.depth / 2 + tableLegShape.depth / 2 }, rotation: { x: 0, y: 0, z: 0 } },
  },
  {
    shape: tableLegShape,
    transform: { position: { x: 0 + tableTopShape.width / 2 - tableLegShape.width / 2, y: -tableTopShape.height / 2 - tableLegShape.height / 2, z: 0 - tableTopShape.depth / 2 + tableLegShape.depth / 2 }, rotation: { x: 0, y: 0, z: 0 } },
  },
  {
    shape: tableLegShape,
    transform: { position: { x: 0 - tableTopShape.width / 2 + tableLegShape.width / 2, y: -tableTopShape.height / 2 - tableLegShape.height / 2, z: 0 + tableTopShape.depth / 2 - tableLegShape.depth / 2 }, rotation: { x: 0, y: 0, z: 0 } },
  },
  {
    shape: tableLegShape,
    transform: { position: { x: 0 + tableTopShape.width / 2 - tableLegShape.width / 2, y: -tableTopShape.height / 2 - tableLegShape.height / 2, z: 0 + tableTopShape.depth / 2 - tableLegShape.depth / 2 }, rotation: { x: 0, y: 0, z: 0 } },
  },
]);
const stepShape = physicsWorld.createBox({ width: 3, height: 0.2, depth: 1.5, convexRadius: 0.01 });

const tempPosition = new Vector3();
const tempRotation = new Quaternion();
const tempScale = new Vector3();
const tempMatrix = new Matrix4();

const cameraTurningSpeed = .001;

const character = new CharacterController(physicsWorld, {
  inertiaDecayRate: 100,
  gravityScale: 1,
  walkingSpeed: 9,
  jumpingSpeed: 9,
  canControlMovementDuringJump: true,
  shouldCharacterStickToFloor: true,
});


const moveInput = new Vector2();
const aimInput = new Vector2();

const characterRadius = .4;
const characterHeight = .9;
// total height = height + 2 * radius = 1.7

// we will call this function once the gltf is loaded, since we load suzanne (the monkey) from the gltf
function createBodiesAndMeshes(gltf: GLTF) {
  // create the character
  characterBody = physicsWorld.createKinematicBody({
    shape: physicsWorld.createCapsule({ radius: characterRadius, height: characterHeight }),
    position: [5, 5, 5],
    orientation: [0, 0, 0],
    belongsToGroups: NoneFlag,
    collidesWithGroups: NoneFlag,
  });
  character.setBody(characterBody);
  characterMesh = new Mesh(new CapsuleGeometry(characterRadius, characterHeight, 8, 32), new MeshLambertMaterial({ color: 0xffaa00 }));
  characterMesh.castShadow = true;
  scene.add(characterMesh);



  // create suzanne from the gltf
  gltf.scene.traverse((child) => {
    if (child instanceof Mesh) {
      suzanneMesh = child;
      const suzanneGeo = (child.geometry as BufferGeometry);
      suzanneShape = physicsWorld.createTriangleMesh({
        vertexPositions: suzanneGeo.getAttribute("position").array as Float32Array,
        faceIndices: suzanneGeo.getIndex()!.array as Uint32Array,
      });
    }
  });
  suzanneBody = physicsWorld.createStaticBody({
    shape: suzanneShape,
    position: { x: 0, y: 1.1, z: 0 },
    restitution: 0.2,
    frictionFunction: CoefficientFunctionType.average,
    restitutionFunction: CoefficientFunctionType.average,
  });
  suzanneMesh.material = new MeshLambertMaterial({ color: 0xff88aa });
  suzanneMesh.castShadow = true;
  suzanneMesh.position.set(0, 1.1, 0);
  scene.add(suzanneMesh);


  // create the ground
  groundBody = physicsWorld.createStaticBody({
    shape: groundShape,
    position: { x: 0, y: -0.5, z: 0 },
    restitution: 0.4,
    friction: 0.95,
    frictionFunction: CoefficientFunctionType.average,
    restitutionFunction: CoefficientFunctionType.average,
  });
  groundMesh = new Mesh(new BoxGeometry(15, 1, 15), new MeshLambertMaterial({ color: 0xddff99 }));
  groundMesh.position.set(0, -0.5, 0);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);


  // create the balls
  for (let i = 0; i < 20; i++) {
    ballBodies.push(physicsWorld.createDynamicBody({
      shape: ballShape,
      position: { x: -5 + i * 0.5, y: 7, z: .5 - Math.random() },
      linearVelocity: { x: 1 - Math.random(), y: 3 * Math.random(), z: 0 },
      mass: .45,
      restitution: 0.6,
      friction: 0.8,
      frictionFunction: CoefficientFunctionType.average,
      restitutionFunction: CoefficientFunctionType.average,
    }));

    ballMeshes.push(new Mesh(new SphereGeometry(ballShape.radius, 32, 32), new MeshLambertMaterial({ color: 0x8888ff })));
    ballWireframeMeshes.push(new Mesh(new SphereGeometry(ballShape.radius * 1.1, 8, 8), new MeshLambertMaterial({ color: 0xffffff, wireframe: true })));
    ballMeshes[i].position.set(-5 + i * 0.5, 5, 0);
    ballWireframeMeshes[i].position.set(-5 + i * 0.5, 5, 0);
    ballMeshes[i].castShadow = true;
    ballWireframeMeshes[i].castShadow = false;
    scene.add(ballMeshes[i]);
    scene.add(ballWireframeMeshes[i]);
  }


  // create the table
  tableBody = physicsWorld.createDynamicBody({
    shape: tableShape,
    position: { x: 1.5, y: 6, z: 0 },
    mass: 10,
    restitution: 0.2,
    friction: 0.9,
    frictionFunction: CoefficientFunctionType.average,
    restitutionFunction: CoefficientFunctionType.average,
  });


  // create a box geometry for each of the table's subshapes (which are all boxes), then merge them together
  const geometries: BufferGeometry[] = [];
  tableShape.walkShapes((shape, shapeTransform) => {
    const boxShape = shape as Box;
    const geometry = new BoxGeometry(boxShape.width, boxShape.height, boxShape.depth).toNonIndexed();
    geometry.deleteAttribute("uv");

    tempPosition.copy(shapeTransform.position);
    tempRotation.copy(shapeTransform.rotation);
    tempScale.setScalar(shapeTransform.scale);
    tempMatrix.compose(tempPosition, tempRotation, tempScale);

    geometry.applyMatrix4(tempMatrix);
    geometries.push(geometry);
  });
  const tableGeo = mergeGeometries(geometries, true);
  tableMesh = new Mesh(tableGeo, new MeshLambertMaterial({ color: 0x884422 }));
  tableMesh.position.set(1.5, 6, 0);
  tableMesh.castShadow = true;
  scene.add(tableMesh);


  // create steps/stairs
  const stepGeo = new BoxGeometry(stepShape.width, stepShape.height, stepShape.depth);
  for (let i = 0; i < 15; i++) {
    const stepBody = physicsWorld.createStaticBody({
      shape: stepShape,
      position: { x: 5, y: (.5 + i) * (stepShape.height), z: 2 - i * stepShape.depth * .5 },
      restitution: 0.4,
      friction: 0.95,
      frictionFunction: CoefficientFunctionType.average,
      restitutionFunction: CoefficientFunctionType.average,
    });
    const stepMesh = new Mesh(stepGeo, new MeshLambertMaterial({ color: 0x99ccff }));
    stepMesh.position.copy(stepBody.position);
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    scene.add(stepMesh);
  }
}


function init() {
  // ===== 🖼️ CANVAS, RENDERER, & SCENE =====
  {
    canvas = document.getElementById(`scene`)!;
    renderer = new WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
      antialias: true,
      alpha: true,
      precision: 'highp',
    });
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    scene = new Scene();
    camera = new PerspectiveCamera(75, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.set(0, 3, 8);
  }

  // ===== 👨🏻‍💼 LOADING MANAGER =====
  {
    loadingManager = new LoadingManager()

    gltfLoader = new GLTFLoader(loadingManager);
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath( assetPath );
    gltfLoader.setDRACOLoader( dracoLoader );
    gltfLoader.load( modelsPath, (gltf) => {
      createBodiesAndMeshes(gltf);

      isLoaded = true;
    });
  }

  // ===== 💡 LIGHTS =====
  {
    ambientLight = new AmbientLight(0xaaccff, .4);
    directionalLight = new DirectionalLight(0xffeeaa, 1.3);
    directionalLight.castShadow = true;
    directionalLight.shadow.radius = 2;
    directionalLight.shadow.bias = 0.0001;
    directionalLight.shadow.camera.near = 0.1;
    directionalLight.shadow.camera.far = 500;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    directionalLight.shadow.mapSize.width = 1024 * 2;
    directionalLight.shadow.mapSize.height = 1024 * 2;
    directionalLight.position.set(5, 5, 5);
    scene.add(ambientLight);
    scene.add(directionalLight);
  }
}

function onResize() {
  if (resizeRendererToDisplaySize(renderer, pixelRatio)) {
    const canvas = renderer.domElement;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
}

window.addEventListener('resize', onResize, false);

const isDown = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jump: false,
};

function keyDownListener(event: KeyboardEvent) {
  switch (event.code) {
    case 'KeyW':
    case 'ArrowUp':
      isDown.forward = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      isDown.backward = true;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      isDown.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      isDown.right = true;
      break;
    case 'Space':
      isDown.jump = true;
      break;
  }
}

function keyUpListener(event: KeyboardEvent) {
  switch (event.code) {
    case 'KeyW':
    case 'ArrowUp':
      isDown.forward = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      isDown.backward = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      isDown.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      isDown.right = false;
      break;
    case 'Space':
      isDown.jump = false;
      break;
  }
}

document.addEventListener('keydown', keyDownListener, false);
document.addEventListener('keyup', keyUpListener, false);

let isPointerLocked = false;
let azimuthalAngle = 0;
let azimuthalAngleDamped = 0;

function pointerLockChangeListener() {
  isPointerLocked = Boolean(document.pointerLockElement);
}

// note: this can be called multiple times per frame
function pointerMoveListener(e: MouseEvent) {
  aimInput.x += e.movementX;
  aimInput.y += e.movementY;
}

function pointerDownListener(e: PointerEvent) {
  if (!isPointerLocked) {
    canvas.requestPointerLock();
  }
}

document.addEventListener('pointerlockchange', pointerLockChangeListener);
window.addEventListener('mousemove', pointerMoveListener);
document.addEventListener('pointerdown', pointerDownListener);

function rotateAroundZero(vec2: Vector2, angle: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = vec2.x;

  vec2.x = x * c + vec2.y * s;
  vec2.y = x * s - vec2.y * c;
}

let now: number;
let previousNow: number;
let deltaS: number;

function update() {
  requestAnimationFrame(update);

  now = performance.now();
  if (previousNow === undefined) {
    previousNow = now - 16;
  }

  deltaS = (now - previousNow) / 1000;
  deltaS = Math.min(deltaS, 0.033); // cap deltaS to avoid large time jumps (e.g. when user is in another tab)

  previousNow = now;

  if (!isLoaded) {
    return;
  }

  physicsWorld.takeOneStep(deltaS);

  moveInput.set(0, 0);
  if (isDown.forward) {
    moveInput.y += 1;
  }
  if (isDown.backward) {
    moveInput.y -= 1;
  }
  if (isDown.left) {
    moveInput.x -= 1;
  }
  if (isDown.right) {
    moveInput.x += 1;
  }
  moveInput.normalize();

  const cameraAngle = Math.atan2(character.position.x - camera.position.x, camera.position.z - character.position.z);
  rotateAroundZero(moveInput, cameraAngle);
  character.setTargetMovement(moveInput.x, moveInput.y, isDown.jump);
  character.update(deltaS);

  characterMesh.position.copy(characterBody.position);
  characterMesh.quaternion.copy(characterBody.orientation);

  azimuthalAngle -= aimInput.x * cameraTurningSpeed;
  // very fast decay, i.e. very little damping. we do want a tiny bit of damping because pointer movement is in whole pixels, and that looks jittery
  azimuthalAngleDamped = decayTo(azimuthalAngleDamped, azimuthalAngle, deltaS, 25);

  camera.position.x = characterMesh.position.x + Math.sin(azimuthalAngleDamped) * 6;
  camera.position.z = characterMesh.position.z + Math.cos(azimuthalAngleDamped) * 6;

  // we damp the camera height a lot, ideally we should also damp the player's rendered position a bit too especially for stairs
  camera.position.y = decayTo(camera.position.y, characterMesh.position.y + 3, deltaS, 4);
  camera.lookAt(characterMesh.position.x, characterMesh.position.y + 1.5, characterMesh.position.z);

  aimInput.set(0, 0);

  suzanneMesh.position.set(suzanneBody.position.x, suzanneBody.position.y, suzanneBody.position.z);
  suzanneMesh.quaternion.set(suzanneBody.orientation.x, suzanneBody.orientation.y, suzanneBody.orientation.z, suzanneBody.orientation.w);

  groundMesh.position.set(groundBody.position.x, groundBody.position.y, groundBody.position.z);
  groundMesh.quaternion.set(groundBody.orientation.x, groundBody.orientation.y, groundBody.orientation.z, groundBody.orientation.w);

  for (let i = 0; i < ballBodies.length; i++) {
    const ballBody = ballBodies[i];
    ballMeshes[i].position.set(ballBody.position.x, ballBody.position.y, ballBody.position.z);
    ballMeshes[i].quaternion.set(ballBody.orientation.x, ballBody.orientation.y, ballBody.orientation.z, ballBody.orientation.w);

    ballWireframeMeshes[i].position.set(ballBody.position.x, ballBody.position.y, ballBody.position.z);
    ballWireframeMeshes[i].quaternion.set(ballBody.orientation.x, ballBody.orientation.y, ballBody.orientation.z, ballBody.orientation.w);
  }

  tableMesh.position.set(tableBody.position.x, tableBody.position.y, tableBody.position.z);
  tableMesh.quaternion.set(tableBody.orientation.x, tableBody.orientation.y, tableBody.orientation.z, tableBody.orientation.w);

  renderer.render(scene, camera);
}

init();
onResize();
update();
