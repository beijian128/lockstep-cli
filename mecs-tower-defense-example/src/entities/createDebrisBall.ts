import { BodyType } from '@perplexdotgg/bounce';
import { EntityInput } from '@perplexdotgg/mecs';
import createEntityFromTemplate from '../helpers/createEntityFromTemplate';
import { collisionFlags, physicsWorld } from '../systems/physics';
import timingSystem from '../systems/timing';
import Entity from './Entity';

export const debrisBallRadius = .45;

const debrisBallShape = physicsWorld.createSphere({ radius: debrisBallRadius });

const debrisBallTemplate: EntityInput<Entity> = {
  threeInstanced: {
    key: 'debrisSphere-debris',
  },
  visible: true,
  // debrisBall: undefined,
  transform: {
    scale: [debrisBallRadius, debrisBallRadius, debrisBallRadius],
  },
  physics: {
    body: {
      type: BodyType.dynamic,
      shape: debrisBallShape,
      mass: .1,
      friction: 0.4,
      restitution: 0.8,
      gravityScale: 1.2,
      belongsToGroups: collisionFlags.Collidable,
      collidesWithGroups: collisionFlags.Collidable,
    }
  },
  timedDestruction: undefined,
};

export function createDebrisBall(data?: EntityInput<Entity> & { isOrange?: boolean }) {
  let { isOrange = false, ...remainingData } = data || {};
  remainingData.timedDestruction ||= {};
  remainingData.timedDestruction.removalTimeS ||= timingSystem.timingInfo.pausableScaledNowS + 2 + Math.random() * 2;
  const entity = createEntityFromTemplate(debrisBallTemplate, remainingData);
  entity.threeInstanced!.setMaterialAttribute('debris', 'isOrange', isOrange ? 1 : 0);
  entity.threeInstanced!.setMaterialAttribute('debris', 'removalTimeS', entity.timedDestruction!.removalTimeS);
  return entity;
}
