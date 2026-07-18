import CameraControls from 'camera-controls';
import * as THREE from 'three/webgpu';
import initDependencyGraph from '../initDependencyGraph';
import recordInputSystem from './recordInput';
import { camera } from './render';
import timingSystem from './timing';

CameraControls.install({ THREE: THREE });

let cameraControls: CameraControls;

async function initAsync(): Promise<CameraControls> {
  const renderer = await initDependencyGraph.getNode('initRenderer')!.awaitData() as THREE.WebGPURenderer;
  cameraControls = new CameraControls( camera, renderer.domElement );
  cameraControls.smoothTime = 5;
  cameraControls.draggingSmoothTime = 5;
  cameraControls.azimuthRotateSpeed = .5;
  cameraControls.polarRotateSpeed = .5;
  cameraControls.dollySpeed = .4;
  cameraControls.truckSpeed = 2;

  cameraControls.setLookAt(-129.41728837219753, 49.555838387865975, 62.050268635823045, -85.09073880955856, 27.038153188339425, 56.74830134754848, false);
  cameraControls.update(16);
  cameraControls.setOrbitPoint(-85.09073880955856, 27.038153188339425, 56.74830134754848);
  return cameraControls;
}

const moveSpeed = 30;

const cameraWorldDirection = new THREE.Vector3();
const orbitDistance = 100;

const frontUpVector = new THREE.Vector2();

function update() {
  camera.getWorldDirection(cameraWorldDirection);

  if (recordInputSystem.moveInput.x !== 0 || recordInputSystem.moveInput.y !== 0) {
    // raw deltaS, since we don't want this to slow down when the timeScale is slowed
    const moveDistance = timingSystem.timingInfo.rawDeltaS * moveSpeed * (recordInputSystem.isPressed.goFast ? 3 : 1);

    cameraControls.truck(recordInputSystem.moveInput.x * moveDistance, 0, false);

    // we change cameraControls from flat camera to fly camera
    const horizontalMovementLength = Math.sqrt(cameraWorldDirection.x * cameraWorldDirection.x + cameraWorldDirection.z * cameraWorldDirection.z);
    const absY = Math.abs(cameraWorldDirection.y);
    frontUpVector.set(horizontalMovementLength, absY).normalize();
    cameraControls.forward(recordInputSystem.moveInput.y * moveDistance * frontUpVector.x, false);
    cameraControls.elevate(recordInputSystem.moveInput.y * moveDistance * frontUpVector.y * Math.sign(cameraWorldDirection.y), false);
  }

  // stay out of the water! otherwise you ruin the brand new camera
  if (camera.position.y < .1) {
    cameraControls.elevate(.11 - camera.position.y, false);
  }

  cameraControls.update(timingSystem.timingInfo.rawDeltaMs);

  // this should probably be done based on raycasting down to the terrain/water
  cameraControls.setOrbitPoint(camera.position.x + cameraWorldDirection.x * orbitDistance, camera.position.y + cameraWorldDirection.y * orbitDistance, camera.position.z + cameraWorldDirection.z * orbitDistance);

  // console.log('camera position', camera.position.x, camera.position.y, camera.position.z, 'look at', camera.position.x + cameraWorldDirection.x * orbitDistance, camera.position.y + cameraWorldDirection.y * orbitDistance, camera.position.z + cameraWorldDirection.z * orbitDistance);
}

const cameraControlsSystem = {
  initAsync,
  update,
};

export default cameraControlsSystem;