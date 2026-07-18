import { Vec3 } from '@perplexdotgg/bounce';
import { EntityReference } from '@perplexdotgg/mecs';
import { createClass, props } from 'monomorph';
import Entity from '../entities/Entity';

const homingProjectileProps = props({
  currentTargetEntity: EntityReference<Entity>((() => Entity) as (() => never)),
  direction: Vec3,
  damage: 0,
  fadeTimeRemainingS: .1,
});

export default class HomingProjectile extends createClass<HomingProjectile>()(homingProjectileProps) {}
