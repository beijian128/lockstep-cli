import { describe, it, expect } from "vitest";
import { Body, BodyPairNode, BodyPairsModule } from "../src/index";
import { BodyPairEdge } from '../src/physics/broadphase/BodyPairsModule';

describe("BodyPairsModule", () => {
  it("should add body pairs", () => {
    const bodies = [];
    for (let i = 0; i < 5; i++) {
      // @ts-ignore
      const body = Body.create({
        position: { x: i, y: 0, z: 0 },
        orientation: { x: 0, y: 0, z: 0 },
      });
      bodies.push(body);
    }

    const bodyPool = new Body.Pool();
    const bodyPairEdgePool =  new BodyPairEdge.Pool();
    const bodyPairNodePool =  new BodyPairNode.Pool();

    const pairs = new BodyPairsModule(bodyPool, bodyPairNodePool, bodyPairEdgePool);
    pairs.createPair(bodies[0], bodies[1]); // AB
    pairs.createPair(bodies[1], bodies[2]); // BC
    pairs.createPair(bodies[0], bodies[2]); // AC
    pairs.createPair(bodies[3], bodies[4]); // DE
    pairs.createPair(bodies[0], bodies[3]); // AD
    pairs.createPair(bodies[4], bodies[0]); // AE
    pairs.destroyPair(bodies[0], bodies[3]); // AD
    const collectedPairs: BodyPairNode[] = [];
    collectedPairs.length = 0;
    for (const pair of pairs.iteratePairsOfOne(bodies[0])) {
      collectedPairs.push(pair);
    }
    collectedPairs.reverse();
    expect(collectedPairs.length).toBe(3);
    expect(collectedPairs[0].bodyA! === bodies[0]).toBe(true);
    expect(collectedPairs[0].bodyB! === bodies[1]).toBe(true);
    expect(collectedPairs[1].bodyA! === bodies[0]).toBe(true);
    expect(collectedPairs[1].bodyB! === bodies[2]).toBe(true);
    expect(collectedPairs[2].bodyA! === bodies[4]).toBe(true);
    expect(collectedPairs[2].bodyB! === bodies[0]).toBe(true);
    collectedPairs.length = 0;
    for (const pair of pairs.iteratePairsOfOne(bodies[1])) {
      collectedPairs.push(pair);
    }
    collectedPairs.reverse();
    expect(collectedPairs.length).toBe(2);
    expect(collectedPairs[0].bodyA! === bodies[0]).toBe(true);
    expect(collectedPairs[0].bodyB! === bodies[1]).toBe(true);
    expect(collectedPairs[1].bodyA! === bodies[1]).toBe(true);
    expect(collectedPairs[1].bodyB! === bodies[2]).toBe(true);
    collectedPairs.length = 0;
    for (const pair of pairs.iteratePairs()) {
      collectedPairs.push(pair);
    }
    expect(collectedPairs.length).toBe(5);
    expect(collectedPairs[0].bodyA! === bodies[0]).toBe(true);
    expect(collectedPairs[0].bodyB! === bodies[1]).toBe(true);
    expect(collectedPairs[1].bodyA! === bodies[1]).toBe(true);
    expect(collectedPairs[1].bodyB! === bodies[2]).toBe(true);
    expect(collectedPairs[2].bodyA! === bodies[0]).toBe(true);
    expect(collectedPairs[2].bodyB! === bodies[2]).toBe(true);
    expect(collectedPairs[3].bodyA! === bodies[3]).toBe(true);
    expect(collectedPairs[3].bodyB! === bodies[4]).toBe(true);
    expect(collectedPairs[4].bodyA! === bodies[4]).toBe(true);
    expect(collectedPairs[4].bodyB! === bodies[0]).toBe(true);
    pairs.destroyAllPairsOfOne(bodies[0]);
    collectedPairs.length = 0;
    for (const pair of pairs.iteratePairs()) {
      collectedPairs.push(pair);
    }
    expect(collectedPairs.length).toBe(2);
    expect(collectedPairs[0].bodyA! === bodies[1]);
    expect(collectedPairs[0].bodyB! === bodies[2]);
    expect(collectedPairs[1].bodyA! === bodies[3]);
    expect(collectedPairs[1].bodyB! === bodies[4]);
  });
});
