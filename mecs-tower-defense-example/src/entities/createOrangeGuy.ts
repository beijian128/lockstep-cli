import { BodyType } from '@perplexdotgg/bounce';
import { EntityInput } from '@perplexdotgg/mecs';
import createEntityFromTemplate from '../helpers/createEntityFromTemplate';
import { collisionFlags, physicsWorld } from '../systems/physics';
import Entity from './Entity';

const orangeGuyShape = physicsWorld.createSphere({ radius: 1 });

const orangeGuyTemplate: EntityInput<Entity> = {
  alive: {
    currentHealth: 100,
    maxHealth: 100,
  },
  threeInstanced: {
    key: 'Orange-theGoodGuys',
  },
  visible: true,
  transform: undefined,
  waypointFollower: undefined,
  physics: {
    body: {
      type: BodyType.kinematic,
      shape: orangeGuyShape,
      friction: 0.4,
      restitution: 0.7,
      collidesWithGroups: collisionFlags.Collidable,
      belongsToGroups: collisionFlags.Collidable | collisionFlags.TurretTarget,
    },
  },
  orangeGuy: undefined,
};

export function createOrangeGuy(data?: EntityInput<Entity>) {
  const orangeGuy = createEntityFromTemplate(orangeGuyTemplate, data);

  orangeGuy.threeInstanced!.setMaterialAttribute('theGoodGuys', 'brightenAmount', 2);
  orangeGuy.threeInstanced!.setMaterialAttribute('theGoodGuys', 'normalizedRecentDamage', 0);

  const healthBar = Entity.create({
    threeSprite: {
      key: 'healthBar',
    },
    visible: true,
    transform: undefined,
    entityFollower: {
      followedEntity: orangeGuy,
      offsetTransform: {
        position: [0, 3, 0],
      },
      isBillboard: true,
    },
  });

  healthBar.threeSprite!.setMaterialAttribute('healthBar', 'health', 1);

  orangeGuy.alive!.healthBarEntity = healthBar;

  orangeGuy.alive!.updateHealthBar();

  return orangeGuy;
}
