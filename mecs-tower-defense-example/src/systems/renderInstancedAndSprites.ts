import { WithComponent } from '@perplexdotgg/mecs';
import Entity from '../entities/Entity';
import { camera } from './render';
import { SpriteMaterialThatHasAttributesKey } from '../init/createSprites';

Entity.queries.visibleInstanced.afterEntityAdded.addListener((entity) => {
  const instancedMesh = entity.threeInstanced!.data.mesh;
  const currentCount = instancedMesh.count;
  entity.threeInstanced!.instanceIndex = currentCount;
  if (!currentCount) {
    instancedMesh.visible = true;
  }
  instancedMesh.count += 1;

  entity.transform!.composeMatrix();

  entity.threeInstanced!.data.entityList.push(entity as Entity);

  entity.threeInstanced!.copyTransformMatrixToInstanceMatrix(entity.transform!);
});

Entity.queries.visibleInstanced.beforeEntityRemoved.addListener((entity) => {
  const { mesh, entityList, attributes, attributeSizes } = entity.threeInstanced!.data;
  const countMinusOne = mesh.count - 1;
  const instanceIndex = entity.threeInstanced!.instanceIndex;

  // If the removed entity is not the last one, we need to swap the last one into its place
  if (instanceIndex < countMinusOne) {
    const lastEntity = entityList.pop()!;
    entityList[instanceIndex] = lastEntity;
    lastEntity.threeInstanced!.instanceIndex = instanceIndex;

    mesh.instanceMatrix.array.copyWithin(instanceIndex * 16, countMinusOne * 16, mesh.count * 16);
    mesh.instanceMatrix.needsUpdate = true;

    for (const attributeKey in attributes) {
      // @ts-ignore
      const attribute = attributes[attributeKey];
      // @ts-ignore
      const itemSize = attributeSizes[attributeKey];
      attribute.array.copyWithin(instanceIndex * itemSize, countMinusOne * itemSize, mesh.count * itemSize);
      attribute.needsUpdate = true;
    }
  } else {
    entityList.pop();
  }

  mesh.count = countMinusOne;
});

function updateThreeMatrix(entity: WithComponent<Entity, 'transform'>, definitelyHasThreeInstanced = false) {
  if (definitelyHasThreeInstanced || entity.hasComponent('threeInstanced')) {
    entity.threeInstanced!.copyTransformMatrixToInstanceMatrix(entity.transform);
  } else if (entity.hasComponent('threeSprite') && 'position' in entity.threeSprite!.data.attributes) {
    // @ts-ignore
    entity.threeSprite!.setMaterialAttribute(entity.threeSprite!.key as SpriteMaterialThatHasAttributesKey, 'position', [entity.transform.position.x, entity.transform.position.y, entity.transform.position.z]);
  }
}

function processEntityThatChanged(entity: WithComponent<Entity, 'transform'>, definitelyHasThreeInstanced = false) {
  // if we are following an entity, make sure its matrix gets updated first
  if (entity.hasComponent('entityFollower')) {
    // if followedEntity has been destroyed
    if (!entity.entityFollower!.followedEntity) {
      entity.removeComponent('entityFollower');
      return;
    }

    const followedEntity = entity.entityFollower!.followedEntity;

    if (followedEntity.hasComponent('transform')) {
      const followedEntityHasChanged = processEntityThatChanged(followedEntity as WithComponent<Entity, 'transform'>);

      if (followedEntityHasChanged) {
        if (entity.entityFollower!.offsetTransform.hasChangedThisFrame) {
          entity.entityFollower!.offsetTransform.composeMatrix();
        }

        entity.transform.matrix.multiplyMatrices(entity.entityFollower!.offsetTransform.matrix, entity.entityFollower!.followedEntity.transform!.matrix);

        // i tried to get billboard working on the vertex shader but couldn't figure it out, so doing it here instead
        if (entity.entityFollower!.isBillboard) {
          entity.transform.decomposeMatrix();
          entity.transform.lookAt(camera.position);
          entity.transform.composeMatrix();
        }

        updateThreeMatrix(entity, definitelyHasThreeInstanced);
        return true;
      }
    }
  }

  if (entity.transform.hasChangedThisFrame) {
    // composeMatrix() sets hasChangedThisFrame to false
    entity.transform.composeMatrix();
    updateThreeMatrix(entity, definitelyHasThreeInstanced);
    return true;
  }
  return false;
}

function update() {
  // we process all the entities that follow first, because they check if the entities that they are following have changed
  // if we do the other order, the followed entity might already be changed and marked to unchanged (since that's the last thing that we do here)
  // currently this doesn't handle if an entity follows another entity that also follows another entity, but we don't have that case right now anyway
  for (const entity of Entity.queries().entityFollowerInstanced) {
    processEntityThatChanged(entity as WithComponent<Entity, 'transform'>, true);
  }
  for (const entity of Entity.queries().entityFollowerSprite) {
    processEntityThatChanged(entity as WithComponent<Entity, 'transform'>, false);
  }
  for (const entity of Entity.queries().visibleInstanced) {
    processEntityThatChanged(entity as WithComponent<Entity, 'transform'>, true);
  }
}

const renderInstancedAndSpritesSystem = {
  update,
};

export default renderInstancedAndSpritesSystem;
