import { Body, type BodyType, type Shape } from '@perplexdotgg/bounce';
import { createClass, InputType, PropertyDefinitionReference, props, ReferenceType } from 'monomorph';
import type Entity from '../entities/Entity';
import { physicsBodyToEntityMap, physicsWorld } from '../systems/physics';
import deepMergeFromTemplate from '../helpers/deepMergeFromTemplate';

const physicsProps = props({
  body: ReferenceType(Body) as unknown as PropertyDefinitionReference<Body | null, false>,
});

export default class Physics extends createClass<Physics>()<typeof physicsProps, { body: Body | (InputType<Body> & { type: BodyType, shape: Shape }) }>(physicsProps) {}

export const physicsComponentConfig = {
  monomorphClass: Physics,

  processDataOnAdd: (data: InputType<Physics>, entity: any) => {
    if (!(data.body instanceof Body)) {
      const origData = data;
      data.body.position = (entity as Entity).transform!.position;
      data.body.orientation = (entity as Entity).transform!.orientation;

      const newData = {
        body: physicsWorld.createBody(data.body as Parameters<typeof physicsWorld.createBody>[0]),
      };

      // @ts-ignore
      deepMergeFromTemplate(newData, origData);
      return newData;
    }
    return data;
  },

  afterComponentAdded: (physicsInstance: Physics, entity: any) => {
    physicsBodyToEntityMap[physicsInstance.body!.poolIndex] = entity;
  },

  beforeComponentRemoved: (physicsInstance: Physics) => {
    if (physicsInstance.body) {
      physicsBodyToEntityMap[physicsInstance.body.poolIndex] = null;
      physicsWorld.destroyBody(physicsInstance.body);
    }
  },
};
