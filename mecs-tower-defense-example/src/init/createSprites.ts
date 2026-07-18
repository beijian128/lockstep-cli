import { BufferAttribute, Sprite, SpriteNodeMaterial } from 'three/webgpu';
import Entity from '../entities/Entity';
import { SpriteAttributeConfig } from '../materials/attributeLogic';
import healthBar from '../materials/healthBar';
import spark from '../materials/spark';
import { scene } from '../systems/render';
import { RenderOrder } from './createInstancedMeshes';


export const spriteMaterials = {
  healthBar,
  spark,
} as const satisfies{
  [key: string]: {
    material: SpriteNodeMaterial;
    attributeConfig?: SpriteAttributeConfig<any>;
    spriteOptions?: ExtraMeshOptions;
  };
};

export type SpriteMaterialKey = keyof typeof spriteMaterials;

export type SpriteMaterialThatHasAttributesKey = {
  [K in SpriteMaterialKey]: (typeof spriteMaterials)[K] extends { attributeConfig: any } ? K : never
}[SpriteMaterialKey];

export type SpriteData<M> = {
  sprite: Sprite;
  material: SpriteNodeMaterial;
  entityList: Entity[];
  attributes: {
    [key in keyof (M extends { bufferAttributes: infer B } ? B : M)]: BufferAttribute;
  }
  attributeSizes: {
    [key in keyof (M extends { bufferAttributes: infer B } ? B : M)]: number;
  }
};

type SpriteDataMap = {
  [spriteKey in SpriteKey]: SpriteData<spriteKey extends `${infer M extends SpriteMaterialKey}` ? (typeof spriteMaterials)[M] : never>;
};

export const spriteMap = {} as SpriteDataMap;

export type SpriteKey = keyof typeof spriteMaterials;

for (const spriteKey in spriteMaterials) {
  const spriteMaterial = spriteMaterials[spriteKey as SpriteMaterialKey];
  const {
    material,
    attributeConfig,
  } = spriteMaterial;
  const arrays: { [key: string]: Float32Array } = {};
  const attributeSizes: { [key: string]: number } = {};
  const bufferAttributes: { [key: string]: BufferAttribute } = {};

  if (attributeConfig) {
    for (const attributeKey in attributeConfig.attributeMetadata) {
      const { size, array, bufferAttribute } = attributeConfig.attributeMetadata[attributeKey as keyof typeof attributeConfig.attributeMetadata];
      arrays[attributeKey] = array;
      attributeSizes[attributeKey] = size;
      bufferAttributes[attributeKey] = bufferAttribute;
    }
  }

  const sprite = new Sprite(material);

  // @ts-ignore
  const spriteOptions = spriteMaterial['spriteOptions'];

  sprite.receiveShadow = spriteOptions?.receiveShadow ?? false;
  sprite.frustumCulled = spriteOptions?.frustumCulled ?? false;
  sprite.matrixAutoUpdate = spriteOptions?.matrixAutoUpdate ?? false;
  sprite.matrixWorldAutoUpdate = spriteOptions?.matrixWorldAutoUpdate ?? false;
  sprite.renderOrder = spriteOptions?.renderOrder ?? RenderOrder.default;

  // not used by other code, just helpful for debugging in console etc
  sprite.name = spriteKey;

  // will be set based on entities later
  sprite.count = 0;
  sprite.visible = spriteOptions?.visible ?? false;

  scene.add(sprite);

  spriteMap[`${spriteKey}` as SpriteKey] = {
    sprite: sprite,
    material,
    entityList: [],
    // @ts-ignore
    attributes: bufferAttributes,
    // @ts-ignore
    attributeSizes,
  };
}
