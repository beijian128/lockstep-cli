import Entity from '../entities/Entity';
import decayTo from '../helpers/decayTo';
import timingSystem from './timing';


function flashDamage(entity: Entity) {
  if (entity.hasComponent('threeInstanced')) {
    entity.threeInstanced!.setMaterialAttribute('theGoodGuys', 'normalizedRecentDamage', entity.alive!.recentDamage * 15 / entity.alive!.maxHealth);
  }
}


function update() {
  for (const entity of Entity.queries().aliveVisible) {
    // gradually reduce recentDamage over time
    if (entity.alive!.recentDamage > 0) {
      entity.alive!.recentDamage = decayTo(entity.alive!.recentDamage, 0, timingSystem.timingInfo.scaledDeltaS, 7);
      if (entity.alive!.recentDamage <= 0) {
        entity.alive!.recentDamage = 0;
      }
      // update the material attribute to reflect recent damage
      flashDamage(entity as Entity);
    }
  }
}

const damageIndicatorSystem = {
  flashDamage,
  update,
};

export default damageIndicatorSystem;
