import { createClass, CustomType, PropertyDefinition, props, StringType } from 'monomorph';
import { BufferAttribute } from 'three/webgpu';
import { InstancedMeshData, InstancedMeshKey, instancedMeshMap, InstancedMaterialThatHasAttributesKey } from '../init/createInstancedMeshes';
import { materials } from '../systems/materials';
import Transform from './Transform';

const matrixArray = new Float32Array(16);

const threeInstancedProps = props({
  key: StringType() as PropertyDefinition<InstancedMeshKey, false>,
  instanceIndex: -1,
  data: CustomType() as PropertyDefinition<InstancedMeshData<any>, true>,
});

export default class ThreeInstanced extends createClass<ThreeInstanced>()(threeInstancedProps) {
  setMaterialAttribute<M extends InstancedMaterialThatHasAttributesKey>(materialKey: M, attributeKey: keyof ((typeof materials)[M]['attributeConfig']['attributes']), value: number | number[], startOffset = 0) {
    const attribute = this.data!.attributes[attributeKey as keyof ((typeof materials)[M]['attributeConfig']['attributes'])] as BufferAttribute;

    // extra check in dev only
    // #v-ifdef DEV
    if (!attribute) {
      throw new Error(`Attribute ${String(attributeKey)} not found on material ${materialKey} for instanced mesh ${this.key}`);
    }
    const itemSize = this.data!.attributeSizes[attributeKey as keyof (typeof instancedMeshMap)[InstancedMeshKey]['attributeSizes']];
    if (startOffset < 0 || startOffset >= itemSize || (Array.isArray(value) && (startOffset + value.length > itemSize))) {
      throw new Error('Tried to write attribute data out of bounds for this instance');
    }
    // #v-endif

    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        attribute.setComponent(this.instanceIndex, startOffset + i, value[i]);
      }
    } else {
      attribute.setComponent(this.instanceIndex, startOffset, value);
    }
    attribute.needsUpdate = true;
  }

    copyTransformMatrixToInstanceMatrix(transform: Transform) {
      matrixArray[0] = transform.matrix.e0;
      matrixArray[1] = transform.matrix.e1;
      matrixArray[2] = transform.matrix.e2;
      matrixArray[3] = transform.matrix.e3;
      matrixArray[4] = transform.matrix.e4;
      matrixArray[5] = transform.matrix.e5;
      matrixArray[6] = transform.matrix.e6;
      matrixArray[7] = transform.matrix.e7;
      matrixArray[8] = transform.matrix.e8;
      matrixArray[9] = transform.matrix.e9;
      matrixArray[10] = transform.matrix.e10;
      matrixArray[11] = transform.matrix.e11;
      matrixArray[12] = transform.matrix.e12;
      matrixArray[13] = transform.matrix.e13;
      matrixArray[14] = transform.matrix.e14;
      matrixArray[15] = transform.matrix.e15;

      this.data.mesh.instanceMatrix.array.set(matrixArray, this.instanceIndex * 16);
      this.data.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const threeInstancedComponentConfig = {
  monomorphClass: ThreeInstanced,

  afterComponentAdded: (componentInstance: ThreeInstanced, entity: any, componentKey: string) => {
    // extra check in dev only
    // #v-ifdef DEV
    if (!((componentInstance.key) in instancedMeshMap)) {
      console.log('error on entity', componentKey, entity, instancedMeshMap);
      throw new Error(`Instanced mesh with key ${componentInstance.key} not found in the instancedMeshMap. Update createInstancedMeshes.ts to include this geometry/material combo.`);
    }
    // #v-endif

    if (!componentInstance.data) {
      componentInstance.data = instancedMeshMap[componentInstance.key]!;
    }
  },
};
