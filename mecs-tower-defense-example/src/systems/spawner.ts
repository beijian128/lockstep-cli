import { createOrangeGuy } from '../entities/createOrangeGuy';
import timingSystem from './timing';

const timeBetweenSpawnsS = .36;
// we only have one spawner so we just store the state here, if we want multiple spawners we would store this in a spawner component
// potentially the timeBetweenSpawnsS would be a component property as well
let previousSpawnTime = -timeBetweenSpawnsS;

function update() {
  if ((timingSystem.timingInfo.pausableScaledNowS - previousSpawnTime) > timeBetweenSpawnsS) {
    createOrangeGuy({
      orangeGuy: {
        spawnedAtS: timingSystem.timingInfo.pausableScaledNowS,
      },
      transform: {
        position: [-88, -12, 120],
      },
    });
    previousSpawnTime += timeBetweenSpawnsS;
  }
}

const spawnerSystem = {
  update,
};

export default spawnerSystem;
