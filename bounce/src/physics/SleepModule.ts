import { Body, BodyType } from "./Body";
import { BodyPairNode, BodyPairsModule } from "./broadphase/BodyPairsModule";
import { ConstraintPairNode, ConstraintPairsModule } from "./broadphase/ConstraintPairsModule";

function wakeBodyPair(node: BodyPairNode) {
  node.bodyA!.isSleeping = false;
  node.bodyA!.timeWithoutMoving = 0;

  node.bodyB!.isSleeping = false;
  node.bodyB!.timeWithoutMoving = 0;
  return false;
}

export interface SleepOptions {
  isSleepingEnabled: boolean;
  sleepVelocityThreshold: number;
  sleepSpinThreshold: number;
  sleepTimeThreshold: number;
}

export class SleepModule {
  options: SleepOptions;
  contactPairs: BodyPairsModule;
  constraintPairs: ConstraintPairsModule;

  _areAllConnectedBodyPairsReadyToSleep: boolean;

  constructor(contactPairs: BodyPairsModule, constraintPairs: ConstraintPairsModule, options?: Partial<SleepOptions>) {
    this.options = {
      isSleepingEnabled: true,
      sleepVelocityThreshold: 0.03,
      sleepSpinThreshold: 0.03,
      sleepTimeThreshold: 0.5,
      ...(options || {}),
    };
    this.contactPairs = contactPairs;
    this.constraintPairs = constraintPairs;

    this._areAllConnectedBodyPairsReadyToSleep = true;
  }

  wakeBodyUp(body: Body) {
    if (!body.isSleeping) {
      return;
    }

    body.isSleeping = false;
    body.timeWithoutMoving = 0;

    if (body.firstPotentialPairEdge) {
      this.contactPairs.walk(body.firstPotentialPairEdge.node!, wakeBodyPair);
    }

    if (body.firstPotentialConstraintPairEdge) {
      this.constraintPairs.walk(body.firstPotentialConstraintPairEdge.node!, wakeBodyPair);
    }
  }

  updateBodySleepStates(bodies: typeof Body.Pool | typeof Body.ReferenceList, timeStepSizeSeconds: number) {
    if (!this.options.isSleepingEnabled) {
      return;
    }

    const sleepVelocityThresholdSquared = this.options.sleepVelocityThreshold ** 2;
    const sleepSpinThresholdSquared = this.options.sleepSpinThreshold ** 2;

    for (const body of bodies) {
      const velocityMagnitudeSquared = body.linearVelocity.squaredLength();
      const spinMagnitudeSquared = body.angularVelocity.squaredLength();

      if (!body.isSleepingEnabled) {
        continue;
      }

      if (
        velocityMagnitudeSquared < sleepVelocityThresholdSquared &&
        spinMagnitudeSquared < sleepSpinThresholdSquared
      ) {
        body.timeWithoutMoving += timeStepSizeSeconds;
      } else {
        body.timeWithoutMoving = 0;
      }
    }

    buildAndSleepIslands(bodies, this.options.sleepTimeThreshold);
  }

  isBodyPairAwake(bodyA: Body, bodyB: Body) {
    return bodyA.isSleeping === false && bodyB.isSleeping === false;
  }
}

let sleepVisitGeneration = 0;
const stack: Body[] = [];
const island: Body[] = [];

function buildAndSleepIslands(bodies: typeof Body.Pool | typeof Body.ReferenceList, sleepTimeThreshold: number) {
  const visitGeneration = ++sleepVisitGeneration;

  for (const seedBody of bodies) {
    if (seedBody.type === BodyType.static) {
      continue;
    }
    if (seedBody.sleepVisitGeneration === visitGeneration) {
      continue;
    }
    if (seedBody.isSleeping) {
      continue;
    }

    // start a new island from this body
    stack.length = 0;
    stack.push(seedBody);
    island.length = 0;
    let allReady = true;

    while (stack.length) {
      const body = stack.pop()!;
      if (body.sleepVisitGeneration === visitGeneration) {
        continue;
      }

      body.sleepVisitGeneration = visitGeneration;
      island.push(body);

      const isCurrentBodyReadyToSleep = body.isReadyToSleep(sleepTimeThreshold);
      if (!isCurrentBodyReadyToSleep) {
        allReady = false;
      }

      // traverse contacts
      for (let e = body.firstPotentialPairEdge; e; e = e.next) {
        const node = e.node!;
        const other = node.bodyA === body ? node.bodyB! : node.bodyA!;
        if (other.type !== BodyType.static && other.sleepVisitGeneration !== visitGeneration) {
          stack.push(other);
        }
      }

      // traverse constraints
      for (let e = body.firstPotentialConstraintPairEdge; e; e = e.next) {
        const node = e.node!;
        const other = node.bodyA === body ? node.bodyB! : node.bodyA!;
        if (other.type !== BodyType.static && other.sleepVisitGeneration !== visitGeneration) {
          stack.push(other);
        }
      }
    }

    // set sleep for the entire island
    if (allReady) {
      for (const body of island) {
        // body.sleep();
        body.isSleeping = true;
      }
    } else {
      for (const body of island) {
        // body.wakeUp();
        body.isSleeping = false;
      }
    }
  }
}
