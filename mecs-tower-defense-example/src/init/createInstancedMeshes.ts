import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, StaticDrawUsage } from 'three/webgpu';
import Entity from '../entities/Entity';
import initDependencyGraph from '../initDependencyGraph';
import { AttributeConfig } from '../materials/attributeLogic';
import { materials } from '../systems/materials';
import { scene } from '../systems/render';

type InstanceMeshOptions = [
  geometryKey: string,
  materialKey: MaterialKey,
  maxCount: number,
  isStaticDrawUsage?: boolean,
  instancedMeshOptions?: ExtraMeshOptions,
];

const maxTurrets = 50;
export const maxOrangeGuys = 150;

// geometry name, material name, max instances, isStaticDrawUsage, extra options
// note: geometry name follows a convention:
// - uppercase first letter for meshes from the GLTF (src/init/readDataFromGltf.ts)
// - lowercase first letter for procedural geometries (src/init/createProceduralGeometry.ts)
const instancedMeshCombos = [
  // dynamic draw usage for moving things
  ['Orange', 'theGoodGuys', maxOrangeGuys],
  ['debrisSphere', 'debris', maxOrangeGuys * 2],
  ['TurretEye', 'theGoodGuys', maxTurrets],
  ['sphere', 'homingProjectile', maxOrangeGuys, false, {
    castShadow: false,
    receiveShadow: false,
  }],
  ['laserBeam', 'laserBeam', maxTurrets, false, {
    castShadow: false,
    receiveShadow: false,
  }],

  // static draw usage for non-moving things
  ['Base', 'theGoodGuys', 1, true],
  ['Terrain', 'terrain', 1, true],
  ['Turret', 'theGoodGuys', maxTurrets, true],
  ['TurretBase', 'theGoodGuys', maxTurrets * 4, true],
  ['sphere', 'debugSphere', maxTurrets * 2, true, {
    castShadow: false,
    receiveShadow: false,
  }],
] as const satisfies InstanceMeshOptions[];


export const enum RenderOrder {
  first,
  default,
  last,
};

export type InstancedMeshData<M> = {
  mesh: InstancedMesh;
  entityList: Entity[];
  attributes: {
    [key in keyof (M extends { bufferAttributes: infer B } ? B : M)]: BufferAttribute;
  },
  attributeSizes: {
    [key in keyof (M extends { bufferAttributes: infer B } ? B : M)]: number;
  }
};

type InstancedMeshDataMap = {
  [instancedMeshKey in InstancedMeshKey]: InstancedMeshData<instancedMeshKey extends `${infer G}-${infer M extends MaterialKey}` ? (typeof materials)[M] : never>;
};

export const instancedMeshMap = {} as InstancedMeshDataMap;

type GetUniqueMeshCombos<S> = S extends Array<any> ? `${(S[0] extends string ? S[0] : '')}-${(S[1] extends string ? S[1] : '')}` : never;

export type InstancedMeshKey = GetUniqueMeshCombos<(typeof instancedMeshCombos)[number]>;
export type MaterialKey = keyof typeof materials;
export type InstancedMaterialThatHasAttributesKey = {
  [K in MaterialKey]: (typeof materials)[K] extends { attributeConfig: any } ? K : never
}[MaterialKey];

export default async function createInstancedMeshes() {
  const geometryMap = await initDependencyGraph.getNode('readDataFromGltf')!.awaitData()! as Map<string, BufferGeometry>;

  for (const [geometryKey, materialKey, maxCount, isStaticDrawUsage, instancedMeshOptions] of (instancedMeshCombos as InstanceMeshOptions[])) {
    const geometry = geometryMap.get(geometryKey);
    if (!geometry) {
      console.warn(`Geometry ${geometryKey} not found for instanced mesh`);
      continue;
    }

    const attributes = {};
    const attributeSizes = {};

    if ('attributeConfig' in materials[materialKey]) {
      const attributeConfig = materials[materialKey].attributeConfig as AttributeConfig<any>;
      for (const attributeKey in attributeConfig.attributeMetadata) {
        const { size, usage } = attributeConfig.attributeMetadata[attributeKey];
        const array = new Float32Array(maxCount * size);
        const instancedBufferAttribute = new InstancedBufferAttribute(array, size, false, 1);
        instancedBufferAttribute.setUsage(usage);
        geometry.setAttribute(attributeKey, instancedBufferAttribute);

        // @ts-ignore
        attributes[attributeKey] = instancedBufferAttribute;
        // @ts-ignore
        attributeSizes[attributeKey] = size;
      }
    }


    const instancedMesh = new InstancedMesh(geometry, materials[materialKey].material, maxCount);

    instancedMesh.castShadow = instancedMeshOptions?.castShadow ?? true;
    instancedMesh.receiveShadow = instancedMeshOptions?.receiveShadow ?? true;
    instancedMesh.frustumCulled = instancedMeshOptions?.frustumCulled ?? false;
    instancedMesh.matrixAutoUpdate = instancedMeshOptions?.matrixAutoUpdate ?? false;
    instancedMesh.matrixWorldAutoUpdate = instancedMeshOptions?.matrixWorldAutoUpdate ?? false;
    instancedMesh.renderOrder = instancedMeshOptions?.renderOrder ?? RenderOrder.default;

    // not used by other code, just helpful for debugging in console etc
    instancedMesh.name = `${geometryKey}-${materialKey}`;

    // will be set based on entities later
    instancedMesh.count = 0;
    instancedMesh.visible = instancedMeshOptions?.visible ?? false;

    instancedMesh.instanceMatrix.setUsage(instancedMeshOptions?.instanceMatrixUsage ?? (isStaticDrawUsage ? StaticDrawUsage : DynamicDrawUsage));

    scene.add(instancedMesh);

    instancedMeshMap[`${geometryKey}-${materialKey}` as InstancedMeshKey] = {
      mesh: instancedMesh,
      entityList: [],
      // @ts-ignore
      attributes,
      // @ts-ignore
      attributeSizes,
    };
  }

  return scene;
}