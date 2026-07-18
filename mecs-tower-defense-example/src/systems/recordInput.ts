import { Vector2 } from 'three/webgpu';
import decayTo from '../helpers/decayTo';
import timingSystem from './timing';

const moveInput = new Vector2();
const targetMoveInput = new Vector2();

const isDown = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  goFast: false,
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
    case 'ShiftLeft':
    case 'ShiftRight':
      isDown.goFast = true;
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
    case 'ShiftLeft':
    case 'ShiftRight':
      isDown.goFast = false;
      break;
  }
}

document.addEventListener('keydown', keyDownListener, false);
document.addEventListener('keyup', keyUpListener, false);


function update () {
  targetMoveInput.set(0, 0);
  if (isDown.forward) {
    targetMoveInput.y += 1;
  }
  if (isDown.backward) {
    targetMoveInput.y -= 1;
  }
  if (isDown.left) {
    targetMoveInput.x -= 1;
  }
  if (isDown.right) {
    targetMoveInput.x += 1;
  }
  if (isDown.forward || isDown.backward || isDown.left || isDown.right) {
    targetMoveInput.normalize();
  }

  // decay to add movement momentum
  moveInput.x = decayTo(moveInput.x, targetMoveInput.x, timingSystem.timingInfo.rawDeltaMs, .1);
  moveInput.y = decayTo(moveInput.y, targetMoveInput.y, timingSystem.timingInfo.rawDeltaMs, .1);
  // note that the decay may mean that the final moveInput is not normalized
}

const recordInputSystem = {
  isPressed: isDown,
  moveInput,
  update,
};

export default recordInputSystem;
