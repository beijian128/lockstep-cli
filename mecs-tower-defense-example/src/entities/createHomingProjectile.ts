import { EntityInput } from '@perplexdotgg/mecs';
import createEntityFromTemplate from '../helpers/createEntityFromTemplate';
import Entity from './Entity';

const homingProjectileTemplate: EntityInput<Entity> = {
  threeInstanced: {
    key: 'sphere-homingProjectile',
  },
  visible: true,
  homingProjectile: undefined,
  transform: undefined,
};

export function createHomingProjectile(data?: EntityInput<Entity>) {
  return createEntityFromTemplate(homingProjectileTemplate, data);
}
