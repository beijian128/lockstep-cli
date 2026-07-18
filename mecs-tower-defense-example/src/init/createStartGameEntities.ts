import { degreesToRadians } from '@perplexdotgg/bounce';
import { gui } from '../systems/render';
import { instancedMeshMap } from './createInstancedMeshes';
import { collisionFlags, physicsWorld } from '../systems/physics';
import { shapesFromGltf } from './readHeightMapFromGltf';

// this file (createStartGameEntities.ts) is the first file in the loading order that imports Entity.ts
// due to circular dependencies between Entity.ts and components/Turret.ts, it's important to keep this order
// otherwise the evaluation will happen in the wrong order and an error will be thrown that looks like:
// Uncaught ReferenceError: Cannot access 'Turret' before initialization
// or
// Uncaught ReferenceError: Cannot access 'Entity' before initialization
import { scanDistanceFromTurret, scanRadius } from '../systems/turret';
import { createTurret, turretOrientations, turretPositions } from '../entities/createTurret';
import Entity from '../entities/Entity';
import { AttackType } from '../components/Turret';
import { createDebrisBall } from '../entities/createDebrisBall';
import timingSystem from '../systems/timing';
import createSpark from '../entities/createSpark';

const debugSpheres: Entity[] = [];

export default async function createStartGameEntities() {
  // the -26.02 comes from blender, the raycasting goes to this distance so the height map data is based on that
  const heightMapBody = physicsWorld.createStaticBody({
    shape: shapesFromGltf.HeightMap,
    position: [0, -26.02, 0],
    friction: .8,
    belongsToGroups: collisionFlags.Collidable,
    collidesWithGroups: collisionFlags.Collidable,
  });

  Entity.create({
    threeInstanced: {
      key: 'Base-theGoodGuys',
    },
    visible: true,
    transform: {
      // these numbers are manually copied from blender (can be done automatically too)
      position: [14.7327, 49.2083, -73.6176],
      orientation: [0, degreesToRadians(-7.79868), 0],
    },
  });

  Entity.create({
    threeInstanced: {
      key: 'Terrain-terrain',
    },
    visible: true,
    transform: {
      position: [0, 9.74166, 0],
    },
    physics: {
      body: heightMapBody,
    },
  });

  for (let i = 0; i < turretPositions.length; i++) {
    createTurret({
      turret: {
        attackType: (i % 2) ? AttackType.Laser : AttackType.HomingProjectile,
      },
      transform: {
        position: turretPositions[i],
        orientation: turretOrientations[i],
      },
    });
  }

  // we render a ball of debris and a spark to make sure the shaders are compiled before we need them
  createDebrisBall({
    timedDestruction: {
      removalTimeS: timingSystem.timingInfo.pausableScaledNowS + .1,
    },
  });
  createSpark({
    position: [0, 0, 0],
  });


  // Debug spheres to visualize turret scan and attack ranges

  for (const entity of Entity.queries().turret) {
    const sphere1 = Entity.create({
      threeInstanced: {
        key: 'sphere-debugSphere',
      },
      visible: true,
      transform: {
        position: entity.turret.scanCenter,
        scale: [scanRadius, scanRadius, scanRadius],
      },
    });
    const sphere2 = Entity.create({
      threeInstanced: {
        key: 'sphere-debugSphere',
      },
      visible: true,
      transform: {
        position: entity.transform.position,
        scale: [
          scanRadius + scanDistanceFromTurret,
          scanRadius + scanDistanceFromTurret,
          scanRadius + scanDistanceFromTurret,
        ],
      },
    });

    sphere1.threeInstanced!.setMaterialAttribute('debugSphere', 'sphereColor', entity.turret.attackType === AttackType.Laser ? [1, 0, 0] : [0, 1, 0]);
    sphere2.threeInstanced!.setMaterialAttribute('debugSphere', 'sphereColor', entity.turret.attackType === AttackType.Laser ? [1, 0, 1] : [0, 1, 1]);

    debugSpheres.push(sphere1, sphere2);
  }

  instancedMeshMap['sphere-debugSphere'].mesh.visible = false;

  gui.addFolder('Debug Turret Detect and Attack Range').add({ show: false }, 'show').onChange((value) => {
    instancedMeshMap['sphere-debugSphere'].mesh.visible = value;
  });

}
