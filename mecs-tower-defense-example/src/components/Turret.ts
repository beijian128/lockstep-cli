import { Vec3 } from '@perplexdotgg/bounce';
import { EntityReference } from '@perplexdotgg/mecs';
import { ChildType, createClass, NumberType, PropertyDefinition, props } from 'monomorph';
import Entity from '../entities/Entity';

export const enum AttackType {
  HomingProjectile,
  Laser,
}

const turretProps = props({
  attackType: NumberType(AttackType.HomingProjectile) as PropertyDefinition<AttackType, true>,
  attackRange: 0,
  scanCooldownS: 0,
  attackCooldownS: 0,
  currentTargetEntity: EntityReference<Entity>((() => Entity) as (() => never)),
  laserBeamEntity: EntityReference<Entity>((() => Entity) as (() => never)),
  scanCenter: ChildType(Vec3, undefined, true),
});

export default class Turret extends createClass<Turret>()(turretProps) {
  setTargetIfBetter(target: Entity): void {
    if (
      !this.currentTargetEntity
      // homing projectile prefers the target furthest behind, so that it can get the most shots off at it
      || (this.attackType === AttackType.HomingProjectile && target.orangeGuy!.spawnedAtS > (this.currentTargetEntity?.orangeGuy?.spawnedAtS ?? -Infinity))
      // laser prefers the target with the lowest health
      || (this.attackType === AttackType.Laser && target.alive!.currentHealth < (this.currentTargetEntity?.alive?.currentHealth ?? Infinity))
    ) {
      this.currentTargetEntity = target;
    }
  }
}
