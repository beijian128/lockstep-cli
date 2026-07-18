import { World } from '@perplexdotgg/bounce';

const TIME_STEP = 1 / 30;

export interface SceneObjectInfo {
  body: import('@perplexdotgg/bounce').Body;
  shapeType: 'box' | 'cylinder';
  width: number;
  height: number;
  depth: number;
}

export function createPhysicsWorld(): World {
  return new World({
    gravity: { x: 0, y: -9.81, z: 0 },
    timeStepSizeSeconds: TIME_STEP,
  });
}

export function createSceneObjects(world: World) {
  const groundShape = world.createBox({ width: 30, height: 1, depth: 30, convexRadius: 0.01 });

  const groundBody = world.createStaticBody({
    shape: groundShape,
    position: { x: 0, y: -0.5, z: 0 },
    friction: 0.95,
    restitution: 0.2,
  });

  const pillarShape = world.createBox({ width: 1, height: 3, depth: 1, convexRadius: 0.01 });
  const cylinderShape = world.createCylinder({ radius: 0.5, halfHeight: 2 });

  const obstacleInfos: SceneObjectInfo[] = [
    { body: world.createStaticBody({ shape: pillarShape, position: { x: 5, y: 1.5, z: 0 } }), shapeType: 'box', width: 1, height: 3, depth: 1 },
    { body: world.createStaticBody({ shape: pillarShape, position: { x: -5, y: 1.5, z: 3 } }), shapeType: 'box', width: 1, height: 3, depth: 1 },
    { body: world.createStaticBody({ shape: cylinderShape, position: { x: 0, y: 2, z: -4 } }), shapeType: 'cylinder', width: 0.5, height: 4, depth: 0.5 },
    { body: world.createStaticBody({ shape: cylinderShape, position: { x: 3, y: 2, z: 5 } }), shapeType: 'cylinder', width: 0.5, height: 4, depth: 0.5 },
    { body: world.createStaticBody({ shape: pillarShape, position: { x: -3, y: 1.5, z: -5 } }), shapeType: 'box', width: 1, height: 3, depth: 1 },
  ];

  const stepShape = world.createBox({ width: 3, height: 0.2, depth: 1.5, convexRadius: 0.01 });
  for (let i = 0; i < 8; i++) {
    const body = world.createStaticBody({
      shape: stepShape,
      position: { x: -8, y: 0.5 + i * stepShape.height, z: 6 - i * stepShape.depth * 0.5 },
      friction: 0.95,
      restitution: 0.4,
    });
    obstacleInfos.push({ body, shapeType: 'box', width: 3, height: 0.2, depth: 1.5 });
  }

  return { groundBody, obstacleInfos };
}
