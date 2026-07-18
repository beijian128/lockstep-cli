import { createClass, CustomType, PropertyDefinition, props, StringType } from 'monomorph';
import { SpriteData, SpriteKey, spriteMap, spriteMaterials, SpriteMaterialThatHasAttributesKey } from '../init/createSprites';
import type Entity from '../entities/Entity';

const threeSpriteProps = props({
  key: StringType() as PropertyDefinition<SpriteKey, false>,
  instanceIndex: -1,
  data: CustomType() as PropertyDefinition<SpriteData<any>, true>,
  removalTimeS: Infinity,
  removeEntityWithComponent: true,
});

export default class ThreeSprite extends createClass<ThreeSprite>()(threeSpriteProps) {
  setMaterialAttribute<M extends SpriteMaterialThatHasAttributesKey>(materialKey: M, attributeKey: keyof ((typeof spriteMaterials)[M]['attributeConfig']['attributes']), value: number | number[], startOffset = 0) {
    const bufferAttribute = this.data!.attributes[attributeKey as keyof ((typeof spriteMaterials)[M]['attributeConfig']['attributes'])];
    const array = bufferAttribute.array as Float32Array;

    // extra checks in dev only
    // #v-ifdef DEV
    if (materialKey !== this.key) {
      debugger;
      throw new Error(`Material key ${materialKey} does not match sprite material ${this.data.material.name} for sprite ${this.key}`);
    }

    if (!array) {
      throw new Error(`Attribute ${String(attributeKey)} not found on material ${materialKey} for sprite ${this.key}`);
    }
    const itemSize = this.data!.attributeSizes[attributeKey as keyof (typeof spriteMap)[SpriteKey]];
    if (startOffset < 0 || startOffset >= itemSize || (Array.isArray(value) && (startOffset + value.length > itemSize))) {
      throw new Error('Tried to write attribute data out of bounds for this instance');
    }
    // #v-endif

    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        array[this.instanceIndex * itemSize + startOffset + i] = value[i];
      }
    } else {
      array[this.instanceIndex * itemSize + startOffset] = value;
    }
    bufferAttribute.needsUpdate = true;
  }
}

export const threeSpriteComponentConfig = {
  monomorphClass: ThreeSprite,

  afterComponentAdded: (componentInstance: ThreeSprite, e: any, componentKey: string) => {
    // extra check in dev only
    // #v-ifdef DEV
    if (!((componentInstance.key) in spriteMap)) {
      console.log('error on entity', componentKey, e, spriteMap);
      throw new Error(`Sprite with key ${componentInstance.key} not found in the spriteMap. Update createSprites.ts to include this sprite.`);
    }
    // #v-endif

    // just assigning to have strong types. we can't change this in the params above, because the Entity class doesn't exist yet in the global scope
    const entity = e as Entity;

    if (!componentInstance.data) {
      componentInstance.data = spriteMap[componentInstance.key]!;
    }

    const sprite = entity.threeSprite!.data.sprite;
    const currentCount = sprite.count;
    entity.threeSprite!.instanceIndex = currentCount;
    if (!currentCount) {
      sprite.visible = true;
    }
    sprite.count += 1;

    entity.threeSprite!.data.entityList.push(entity as Entity);
  },

  beforeComponentRemoved(componentInstance: ThreeSprite) {
    const { sprite, entityList, attributes, attributeSizes } = componentInstance.data;
    const countMinusOne = sprite.count - 1;
    const instanceIndex = componentInstance.instanceIndex;

    // If the removed entity is not the last one, we need to swap the last one into its place
    if (instanceIndex < countMinusOne) {
      const lastEntity = entityList.pop()!;
      entityList[instanceIndex] = lastEntity;
      lastEntity.threeSprite!.instanceIndex = instanceIndex;

      for (const attributeKey in attributes) {
        // @ts-ignore
        const attribute = attributes[attributeKey];
        // @ts-ignore
        const itemSize = attributeSizes[attributeKey];
        attribute.array.copyWithin(instanceIndex * itemSize, countMinusOne * itemSize, sprite.count * itemSize);
        attribute.needsUpdate = true;
      }
    } else {
      entityList.pop();
    }

    sprite.count = countMinusOne;
  },
};
