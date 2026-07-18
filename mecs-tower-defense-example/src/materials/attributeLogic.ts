import { attribute, instancedBufferAttribute, instancedDynamicBufferAttribute } from 'three/tsl';
import { AttributeNode, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, Node, StaticDrawUsage, Usage } from 'three/webgpu';

export const typeSizes = {
  float: 1,
  vec2: 2,
  vec3: 3,
  vec4: 4,
  mat3: 9,
  mat4: 16,
} as const;

export type AttributeConfig<T extends Record<string, keyof typeof typeSizes | [keyof typeof typeSizes, boolean]>> = {
  attributes: {
    [K in keyof T]: AttributeNode;
  }
  attributeMetadata: {
    [K in keyof T]: {
      size: number;
      usage: Usage;
    };
  }
}

export type SpriteAttributeConfig<T extends Record<string, keyof typeof typeSizes | [keyof typeof typeSizes, boolean]>> = {
  attributes: {
    [K in keyof T]: Node;
  }
  attributeMetadata: {
    [K in keyof T]: {
      size: number;
      array: Float32Array;
      bufferAttribute: BufferAttribute;
    };
  }
}

export function createAttributeConfig<T extends Record<string, keyof typeof typeSizes | [keyof typeof typeSizes, boolean]>>(config: T): AttributeConfig<T> {
  const result = {
    attributes: {} as AttributeConfig<T>['attributes'],
    attributeMetadata: {} as AttributeConfig<T>['attributeMetadata'],
  } as AttributeConfig<T>;

  for (const key in config) {
    const typeAndStatic = config[key];
    const type: keyof typeof typeSizes = Array.isArray(typeAndStatic) ? typeAndStatic[0] : typeAndStatic;
    // default to dynamic
    const isStatic = Array.isArray(typeAndStatic) ? typeAndStatic[1] : false;

    result.attributes[key] = attribute(key, type);
    result.attributeMetadata[key] = {
      size: typeSizes[type],
      usage: isStatic ? StaticDrawUsage : DynamicDrawUsage,
    };
  }

  return result;
}


export function createSpriteAttributeConfig<T extends Record<string, keyof typeof typeSizes | [keyof typeof typeSizes, boolean]>>(config: T, maxCount: number): SpriteAttributeConfig<T> {
  const result = {
    attributes: {} as SpriteAttributeConfig<T>['attributes'],
    attributeMetadata: {} as SpriteAttributeConfig<T>['attributeMetadata'],
  } as SpriteAttributeConfig<T>;

  for (const key in config) {
    const typeAndStatic = config[key];
    const type: keyof typeof typeSizes = Array.isArray(typeAndStatic) ? typeAndStatic[0] : typeAndStatic;
    // default to dynamic
    const isStatic = Array.isArray(typeAndStatic) ? typeAndStatic[1] : false;

    const array = new Float32Array(maxCount * typeSizes[type]);
    const bufferAttribute = new InstancedBufferAttribute(array, typeSizes[type], false, 1);

    bufferAttribute.usage = isStatic ? StaticDrawUsage : DynamicDrawUsage;

    result.attributes[key] = isStatic ? instancedBufferAttribute(bufferAttribute, type) : instancedDynamicBufferAttribute(bufferAttribute, type);
    result.attributeMetadata[key] = {
      size: typeSizes[type],
      array,
      bufferAttribute,
    };
  }

  return result;
}
