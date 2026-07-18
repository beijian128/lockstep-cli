import { type EntityInput } from '@perplexdotgg/mecs';
import deepMergeFromTemplate from './deepMergeFromTemplate';
import Entity from '../entities/Entity';

export default (template: EntityInput<Entity>, data?: EntityInput<Entity>, pool?: typeof Entity.Pool) => data
  ? Entity.create(deepMergeFromTemplate(data, template), true, pool)
  : Entity.create(template, true, pool);
