import Entity from '../entities/Entity';
import timingSystem from './timing';

function update() {
  for (const [timedDestruction, entity] of Entity.componentsWithEntities().timedDestruction) {
    if (timingSystem.timingInfo.pausableScaledNowS >= timedDestruction.removalTimeS) {
      entity.destroy();
    }
  }
}

const timedDestructionSystem = {
  update,
};

export default timedDestructionSystem;
