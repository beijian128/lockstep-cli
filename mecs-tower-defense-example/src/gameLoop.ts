import './style.css';

import initDependencyGraph from './initDependencyGraph';
import cameraControlsSystem from './systems/cameraControls';
import damageIndicatorSystem from './systems/damageIndicator';
import debugBvhSystem from './systems/debugBvh';
import dyingOrangeGuySystem from './systems/dyingOrange';
import homingProjectileSystem from './systems/homingProjectile';
import materialsSystem from './systems/materials';
import syncKinematicBodiesSystem from './systems/syncKinematicBodies';
import physicsSystem from './systems/physics';
import recordInputSystem from './systems/recordInput';
import renderInstancedAndSpritesSystem from './systems/renderInstancedAndSprites';
import renderSystem, { renderer } from './systems/render';
import spawnerSystem from './systems/spawner';
import timedDestructionSystem from './systems/timedDestruction';
import timingSystem from './systems/timing';
import turretSystem from './systems/turret';
import waypointFollowerSystem from './systems/waypointFollower';

function gameLoop() {
  // instead of requestAnimationFrame, we use renderer.setAnimationLoop because the inspector gui needs that
  // requestAnimationFrame(gameLoop);

  // updates the timing info (delta time, current time, time scale, etc)
  timingSystem.update();
  // records user inputs
  recordInputSystem.update();

  if (!timingSystem.timingInfo.isSimulationPaused) {
    // spawns orange guys reguarly
    spawnerSystem.update();
    // moves orange guys along their waypoints while they are alive
    waypointFollowerSystem.update();
    // turret targeting and shooting
    turretSystem.update();
    // homing projectile movement and target hit detection
    homingProjectileSystem.update();
    // sync kinematic bodies with their transforms
    syncKinematicBodiesSystem.update();
    // physics simulation step and dynamic body to entity sync
    physicsSystem.update();
    // handle orange guy damage indicator (flashing red/white)
    damageIndicatorSystem.update();
    // manages all the buffer attributes for rendering, including updating the instance matrices
    renderInstancedAndSpritesSystem.update();
    // handle orange guy countdown to death explosion, and debris/vfx creation
    dyingOrangeGuySystem.update();
    // timed destruction (i.e. removal) of entities
    timedDestructionSystem.update();
    // update material uniforms
    materialsSystem.update();
    // when this is enabled in the gui, renders the BVH structure used for collisions and spatial queries
    debugBvhSystem.update();
  }

  // camera movement based on user input
  cameraControlsSystem.update();
  // rendering of the scene
  renderSystem.update();
}


async function init() {
  await initDependencyGraph.traverse();

  // gameLoop();
  renderer.setAnimationLoop(gameLoop);
}

init();
