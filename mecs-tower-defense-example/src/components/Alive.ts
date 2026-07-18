import { EntityReference } from '@perplexdotgg/mecs';
import { createClass, props } from 'monomorph';
import Entity from '../entities/Entity';

const aliveProps = props({
  currentHealth: 100,
  maxHealth: 100,
  recentDamage: 0,
  healthBarEntity: EntityReference<Entity>((() => Entity) as (() => never)),
});

export default class Alive extends createClass<Alive>()(aliveProps) {
  updateHealthBar() {
    if (this.healthBarEntity) {
      const healthPercentage = this.currentHealth / this.maxHealth;
      this.healthBarEntity!.threeSprite!.setMaterialAttribute('healthBar', 'health', healthPercentage);
    }
  }
}

export const aliveComponentConfig = {
  monomorphClass: Alive,

  beforeComponentRemoved(componentInstance: Alive) {
    if (componentInstance.healthBarEntity) {
      componentInstance.healthBarEntity.destroy();
    }
  },
};
