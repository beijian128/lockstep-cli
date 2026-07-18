import { Quat, Vec3 } from '@perplexdotgg/bounce';
import { EntityInput } from '@perplexdotgg/mecs';
import createEntityFromTemplate from '../helpers/createEntityFromTemplate';
import { scanDistanceFromTurret, scanRadius } from '../systems/turret';
import type Entity from './Entity';

const turretBaseTemplate: EntityInput<Entity> = {
  threeInstanced: {
    key: 'TurretBase-theGoodGuys',
  },
  visible: true,
  transform: undefined,
};

const turretEyeTemplate: EntityInput<Entity> = {
  turret: {
    attackRange: scanRadius + scanDistanceFromTurret,
  },
  threeInstanced: {
    key: 'TurretEye-theGoodGuys',
  },
  visible: true,
  transform: undefined,
};

const turretLaserBeamTemplate: EntityInput<Entity> = {
  threeInstanced: {
    key: 'laserBeam-laserBeam',
  },
  transform: undefined,
};

export const turretPositions: [number, number, number][] = [];
export const turretOrientations: [number, number, number, number][] = [];

export const turretBasePositions: [number, number, number][] = [];
export const turretBaseScales: [number, number, number][] = [];

const tempPosition = Vec3.create();
const tempOrientation = Quat.create();

export function createTurret(data: EntityInput<Entity>) {
  tempPosition.reset(data.transform!.position);
  tempOrientation.reset(data.transform!.orientation);

  for (let i = 0; i < turretBasePositions.length; i++) {
    createEntityFromTemplate(turretBaseTemplate, {
      transform: {
        position: [tempPosition.x + turretBasePositions[i][0], tempPosition.y + turretBasePositions[i][1] + 8, tempPosition.z + turretBasePositions[i][2]],
        orientation: tempOrientation,
        scale: turretBaseScales[i],
      },
    });
  }

  const laserBeamEntity = createEntityFromTemplate(turretLaserBeamTemplate, {
    transform: {
      position: [tempPosition.x, tempPosition.y + 12, tempPosition.z],
      orientation: tempOrientation,
    },
  })

  const eyeEntity = createEntityFromTemplate(turretEyeTemplate, {
    turret: {
      laserBeamEntity,
      ...data.turret,
    },
    transform: {
      position: [tempPosition.x, tempPosition.y + 8, tempPosition.z],
      orientation: tempOrientation,
    },
  });

}
