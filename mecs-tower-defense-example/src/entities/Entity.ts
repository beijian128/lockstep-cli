import { type DynamicShape, Vec3 } from '@perplexdotgg/bounce';
import { ComponentMap, createEntityClass, QueryMap } from '@perplexdotgg/mecs';
import damageIndicatorSystem from '../systems/damageIndicator';

import { aliveComponentConfig } from '../components/Alive';
import EntityFollower from '../components/EntityFollower';
import FlagComponent from '../components/FlagComponent';
import HomingProjectile from '../components/HomingProjectile';
import OrangeGuy from '../components/OrangeGuy';
import { physicsComponentConfig } from '../components/Physics';
import { threeInstancedComponentConfig } from '../components/ThreeInstanced';
import { threeSpriteComponentConfig } from '../components/ThreeSprite';
import Transform from '../components/Transform';
import Turret from '../components/Turret';
import WaypointFollower from '../components/WaypointFollower';
import { collisionFlags, physicsBodyToEntityMap, physicsWorld } from '../systems/physics';
import { shapesFromGltf } from '../init/readHeightMapFromGltf';
import timingSystem from '../systems/timing';
import DyingOrangeGuy from '../components/DyingOrangeGuy';
import TimedDestruction from '../components/TimedDestruction';

const components = {
  alive: aliveComponentConfig,
  DyingOrangeGuy,
  EntityFollower,
  HomingProjectile,
  OrangeGuy,
  threeInstanced: threeInstancedComponentConfig,
  threeSprite: threeSpriteComponentConfig,
  TimedDestruction,
  Turret,
  visible: FlagComponent,
  WaypointFollower,

  Transform,
  // Physics component must be defined after the Transform component, so that
  // when an entity is added, the transform component is already present by the time
  // the physics component is being created, so the code in physicsComponentConfig.processDataOnAdd can use it
  // also as a consequence, an entity that has a physics component must have a transform component
  physics: physicsComponentConfig,
} as const satisfies ComponentMap;


const queries = {
  visibleInstanced: {
    with: ['visible', 'threeInstanced', 'transform'],
  },

  turret: {
    with: ['transform', 'turret'],
  },

  physics: {
    with: ['transform', 'physics'],
  },

  waypointFollower: {
    with: ['transform', 'waypointFollower'],
  },

  homingProjectile: {
    with: ['transform', 'homingProjectile'],
  },

  entityFollowerInstanced: {
    with: ['transform', 'entityFollower', 'threeInstanced'],
  },

  entityFollowerSprite: {
    with: ['transform', 'entityFollower', 'threeSprite'],
  },

  aliveVisible: {
    with: ['alive', 'threeInstanced', 'transform', 'visible'],
  },
} as const satisfies QueryMap<typeof components>;

export const enum DamageResult {
  SurvivedDamage,
  DiedToDamage,
  WasAlreadyDead,
}

const tempVelocity = Vec3.create();

export default class Entity extends createEntityClass<Entity>()(components, queries) {
  hide() {
    if (this.visible) {
      this.removeComponent('visible');
    }
  }

  show() {
    if (!this.visible) {
      this.addComponent('visible');
    }
  }

  applyDamage(amount: number) {
    if (this.hasComponent('alive')) {
      this.alive!.currentHealth -= amount;

      if (this.alive!.currentHealth <= 0) {
        this.threeInstanced!.setMaterialAttribute('theGoodGuys', 'normalizedRecentDamage', 0);

        if (this.hasComponent('physics') && this.physics!.body) {
          tempVelocity.copy(this.waypointFollower!.normalizedDirection).scale(10);

          const dynamicBody = physicsWorld.createDynamicBody({
            shape: shapesFromGltf.OrangeHull as DynamicShape,
            position: this.physics!.body!.position,
            orientation: this.physics!.body!.orientation,
            linearVelocity: tempVelocity,
            angularVelocity: this.physics!.body!.angularVelocity,
            friction: this.physics!.body!.friction,
            restitution: this.physics!.body!.restitution,
            belongsToGroups: collisionFlags.Collidable,
            collidesWithGroups: collisionFlags.Collidable,
          });

          physicsBodyToEntityMap[this.physics!.body!.poolIndex] = null;

          physicsWorld.destroyBody(this.physics!.body!);
          this.physics!.body = dynamicBody;

          physicsBodyToEntityMap[dynamicBody.poolIndex] = this;
        }

        this.removeComponent('alive');
        if (this.hasComponent('orangeGuy')) this.removeComponent('orangeGuy');
        if (this.hasComponent('waypointFollower')) this.removeComponent('waypointFollower');

        this.addComponent('dyingOrangeGuy', {
          explodeAtS: timingSystem.timingInfo.pausableScaledNowS + 2 + Math.random() * 2,
        });

        return DamageResult.DiedToDamage;
      }

      this.alive!.recentDamage += amount;

      damageIndicatorSystem.flashDamage(this);

      this.alive!.updateHealthBar();
      return DamageResult.SurvivedDamage;
    }
    return DamageResult.WasAlreadyDead;
  }
}
