import { EntityReference } from '@perplexdotgg/mecs';
import { createClass, props } from 'monomorph';
import Entity from '../entities/Entity';
import Transform from './Transform';


const entityFollowerProps = props({
  followedEntity: EntityReference<Entity>((() => Entity) as (() => never)),
  offsetTransform: Transform,
  // this used to be how the healthBar was implemented; keeping for possible future use
  isBillboard: false,
});

export default class EntityFollower extends createClass<EntityFollower>()(entityFollowerProps) {}
