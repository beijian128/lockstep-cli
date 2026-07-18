import { connectServer, parseServerMessage, sendMatchmakingRequest, sendPlayerInput, sendStateHash } from './network.js';
import type { ServerMessage } from './network.js';
import { InputCapture } from './input.js';
import { createPhysicsWorld, createSceneObjects } from './world-builder.js';
import { initRenderer, initLights, initGroundMesh } from './renderer.js';
import { PlayerManager } from './player-manager.js';
import { GameState, GamePhase, FrameSync, computeStateHash } from './game.js';
import { resizeRendererToDisplaySize } from './helpers/responsiveness.js';
import decayTo from './helpers/decayTo.js';
import { BoxGeometry, CylinderGeometry, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { PlayerInfo } from './network.js';

import './style.css';

const SERVER_URL = 'ws://localhost:8080/ws?format=json';
const PIXEL_RATIO = Math.min(window.devicePixelRatio, 1);
const CAMERA_Y_OFFSET = 3;
const CAMERA_DISTANCE = 6;
const CAMERA_TURNING_SPEED = 0.001;
const HASH_CHECK_INTERVAL = 300;

let ws: WebSocket;
let input: InputCapture;
let world: ReturnType<typeof createPhysicsWorld>;
let sceneObjects: ReturnType<typeof createSceneObjects>;
let playerManager: PlayerManager;
let gameState: GameState;
let frameSync: FrameSync;
let renderer: ReturnType<typeof initRenderer>['renderer'];
let scene: ReturnType<typeof initRenderer>['scene'];
let camera: ReturnType<typeof initRenderer>['camera'];
let debugOverlay: HTMLDivElement;
let matchBtn: HTMLButtonElement;

// Camera state
let isPointerLocked = false;
let azimuthalAngle = 0;
let azimuthalAngleDamped = 0;
let aimInputX = 0;

// Input tracking for change detection
let lastSentMoveX = 0;
let lastSentMoveY = 0;
let lastSentJump = false;
let tickCounter = 0;

function init() {
  const canvas = document.getElementById('scene')!;
  ({ renderer, scene, camera } = initRenderer(canvas));
  initLights(scene);

  debugOverlay = document.createElement('div');
  debugOverlay.id = 'debug-overlay';
  document.body.appendChild(debugOverlay);

  matchBtn = document.createElement('button');
  matchBtn.id = 'match-btn';
  matchBtn.textContent = 'Start Matchmaking';
  matchBtn.style.display = 'none';
  matchBtn.addEventListener('click', () => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      sendMatchmakingRequest(ws, 'Player');
      gameState.phase = GamePhase.Matching;
      matchBtn.style.display = 'none';
      updateDebugOverlay();
    }
  });
  document.body.appendChild(matchBtn);

  input = new InputCapture();
  playerManager = new PlayerManager();
  gameState = new GameState();
  frameSync = new FrameSync();

  // Pointer lock
  document.addEventListener('pointerlockchange', () => {
    isPointerLocked = Boolean(document.pointerLockElement);
  });
  window.addEventListener('mousemove', (e: MouseEvent) => {
    aimInputX += e.movementX;
  });
  canvas.addEventListener('pointerdown', () => {
    if (!isPointerLocked) canvas.requestPointerLock();
  });

  // Resize
  window.addEventListener('resize', onResize, false);
}

function onResize() {
  if (resizeRendererToDisplaySize(renderer, PIXEL_RATIO)) {
    const c = renderer.domElement;
    camera.aspect = c.clientWidth / c.clientHeight;
    camera.updateProjectionMatrix();
  }
}

async function connect() {
  gameState.phase = GamePhase.Connecting;
  updateDebugOverlay();

  ws = await connectServer(SERVER_URL);

  ws.onmessage = (event: MessageEvent) => {
    const msg = parseServerMessage(event.data as ArrayBuffer);
    if (!msg) return;
    handleServerMessage(msg);
  };

  ws.onclose = () => {
    gameState.phase = GamePhase.Idle;
    updateDebugOverlay();
  };

  gameState.phase = GamePhase.Connected;
  matchBtn.style.display = 'block';
  updateDebugOverlay();
}

function handleServerMessage(msg: ServerMessage) {
  const prevPhase = gameState.phase;
  gameState.handleMessage(msg);

  if (msg.type === 'MatchmakingStarted') {
    console.log('Matchmaking: searching for opponents...');
  }

  if (msg.type === 'JoinResponse') {
    console.log(`Assigned player ${msg.playerId}`);
  }

  if (msg.type === 'GameStart') {
    console.log(`Game starting! seed=${msg.randomSeed}, players=${msg.players.length}`);
    matchBtn.style.display = 'none';
    onGameStart(msg.randomSeed, msg.players);
  }

  if (msg.type === 'FrameInput' && gameState.phase === GamePhase.Playing) {
    frameSync.enqueue(msg.tick, msg.players);
  }

  if (msg.type === 'GameOver') {
    console.log(`Game over! Winner: ${msg.winnerName}`);
  }

  if (prevPhase !== gameState.phase) {
    updateDebugOverlay();
  }
}

function onGameStart(randomSeed: number, players: PlayerInfo[]) {
  world = createPhysicsWorld();
  sceneObjects = createSceneObjects(world);

  for (const info of sceneObjects.obstacleInfos) {
    let mesh: Mesh;
    if (info.shapeType === 'cylinder') {
      mesh = new Mesh(
        new CylinderGeometry(info.width, info.width, info.height, 32),
        new MeshLambertMaterial({ color: 0x99ccff }),
      );
    } else {
      mesh = new Mesh(
        new BoxGeometry(info.width, info.height, info.depth),
        new MeshLambertMaterial({ color: 0x99ccff }),
      );
    }
    mesh.position.set(info.body.position.x, info.body.position.y, info.body.position.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  initGroundMesh(scene, sceneObjects.groundBody);

  for (const p of players) {
    playerManager.addPlayer(world, scene, p.playerId);
  }

  console.log(`World created with ${players.length} players, seed=${randomSeed}`);
}

function sendInputIfChanged() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  if (gameState.phase !== GamePhase.Playing && gameState.phase !== GamePhase.Countdown) return;
  if (!playerManager) return;

  const localBody = playerManager.getBody(gameState.localPlayerId);
  if (!localBody) return;

  let moveX = input.getMoveX();
  let moveY = input.getMoveY();
  const jump = input.getJump();

  // Rotate input by camera angle so W always moves character away from camera
  const camX = localBody.position.x + Math.sin(azimuthalAngleDamped) * CAMERA_DISTANCE;
  const camZ = localBody.position.z + Math.cos(azimuthalAngleDamped) * CAMERA_DISTANCE;
  const cameraAngle = Math.atan2(localBody.position.x - camX, camZ - localBody.position.z);
  const c = Math.cos(cameraAngle);
  const s = Math.sin(cameraAngle);
  const rotX = moveX * c + moveY * s;
  const rotY = moveX * s - moveY * c;
  moveX = rotX;
  moveY = rotY;

  if (moveX !== lastSentMoveX || moveY !== lastSentMoveY || jump !== lastSentJump) {
    sendPlayerInput(ws, gameState.localPlayerId, moveX, moveY, jump);
    lastSentMoveX = moveX;
    lastSentMoveY = moveY;
    lastSentJump = jump;
  }
}

function updateCamera(deltaS: number) {
  const localBody = playerManager.getBody(gameState.localPlayerId);
  if (!localBody) return;

  const target = new Vector3(localBody.position.x, localBody.position.y, localBody.position.z);

  azimuthalAngle -= aimInputX * CAMERA_TURNING_SPEED;
  azimuthalAngleDamped = decayTo(azimuthalAngleDamped, azimuthalAngle, deltaS, 25);

  camera.position.x = target.x + Math.sin(azimuthalAngleDamped) * CAMERA_DISTANCE;
  camera.position.z = target.z + Math.cos(azimuthalAngleDamped) * CAMERA_DISTANCE;
  camera.position.y = decayTo(camera.position.y, target.y + CAMERA_Y_OFFSET, deltaS, 4);
  camera.lookAt(target.x, target.y + 1.5, target.z);

  aimInputX = 0;
}

function checkStateHash() {
  if (tickCounter > 0 && tickCounter % HASH_CHECK_INTERVAL === 0) {
    const hash = computeStateHash(world, playerManager, tickCounter);
    sendStateHash(ws, tickCounter, hash);
    console.log(`State hash @ tick ${tickCounter}: ${hash.toString(16)}`);
  }
}

function updateDebugOverlay() {
  let statusLine = '';
  if (gameState.phase === GamePhase.Matching) {
    statusLine = 'Searching for players...';
  }
  debugOverlay.textContent = [
    `Phase: ${gameState.phase}`,
    `Player ID: ${gameState.localPlayerId}`,
    `Tick: ${tickCounter}`,
    `Queue: ${frameSync ? frameSync.queueLength() : 0}`,
    `Players: ${playerManager ? playerManager.allPlayerIds().length : 0}`,
    statusLine,
  ].filter(Boolean).join('\n');
}

function update() {
  requestAnimationFrame(update);

  if (!gameState || gameState.phase === GamePhase.Idle) return;

  sendInputIfChanged();

  if (world && gameState.phase === GamePhase.Playing) {
    const consumed = frameSync.consumeAll(world, playerManager, gameState.localPlayerId);
    tickCounter += consumed;
    checkStateHash();
    playerManager.syncMeshes();
  }

  if (world && playerManager.getBody(gameState.localPlayerId)) {
    updateCamera(1 / 60);
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }

  updateDebugOverlay();
}

// Bootstrap
(async () => {
  init();
  onResize();
  await connect();
  update();
})();
