import Entity from '../entities/Entity';
import { waypointPositions } from '../init/readWaypointPositionsFromGltf';
import timingSystem from './timing';

export const movementSpeed = 10;

// when there's a new waypoint follower, point it at the first waypoint
// also important that we are setting entity.waypointFollower!.normalizedDirection here
Entity.queries.waypointFollower.afterEntityAdded.addListener((entity) => {
  entity.waypointFollower!.waypointIndex = 0;
  let nextPoint = waypointPositions[0];
  entity.transform.lookAt(nextPoint, entity.waypointFollower!.normalizedDirection);
});

function update() {
  for (const entity of Entity.queries().waypointFollower) {
    let nextPoint = waypointPositions[entity.waypointFollower!.waypointIndex];
    const position = entity.transform.position;
    let distanceSquared = (position.x - nextPoint[0]) ** 2 + (position.y - nextPoint[1]) ** 2 + (position.z - nextPoint[2]) ** 2;

    if (distanceSquared < 4) {
      entity.waypointFollower!.waypointIndex ++;

      // wow, totally cheating, they make it all the way to the end only to be instantly destroyed :D
      if (entity.waypointFollower!.waypointIndex >= waypointPositions.length) {
        entity.destroy();
        continue;
      }

      nextPoint = waypointPositions[entity.waypointFollower!.waypointIndex];

      entity.transform.lookAt(nextPoint, entity.waypointFollower!.normalizedDirection);
    }

    position.x += entity.waypointFollower!.normalizedDirection.x * movementSpeed * timingSystem.timingInfo.scaledDeltaS;
    position.y += entity.waypointFollower!.normalizedDirection.y * movementSpeed * timingSystem.timingInfo.scaledDeltaS;
    position.z += entity.waypointFollower!.normalizedDirection.z * movementSpeed * timingSystem.timingInfo.scaledDeltaS;

    entity.transform.hasChangedThisFrame = true;
  }
}

const waypointFollowerSystem = {
  update,
};

export default waypointFollowerSystem;
