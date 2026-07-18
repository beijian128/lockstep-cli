import Entity from '../entities/Entity';

function update() {
  for (const entity of Entity.queries().physics) {
    if (entity.transform.hasChangedThisFrame) {
      const physicsBody = entity.physics.body;
      // would be null if the physics body has been destroyed
      if (!physicsBody) {
        entity.removeComponent('physics');
        continue;
      };

      physicsBody.position.copy(entity.transform.position);
      physicsBody.orientation.copy(entity.transform.orientation);
      physicsBody.commitChanges();

      // entity.transform.hasChangedThisFrame will stay true here, until we update the three instance matrices in the threeMatrixUpdate system
    }
  }
}

const syncKinematicBodiesSystem = {
  update,
};

export default syncKinematicBodiesSystem;
