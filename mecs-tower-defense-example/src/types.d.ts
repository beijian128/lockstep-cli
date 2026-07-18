import { float } from 'three/tsl';

declare global {
  type AttributeSizes<T> = {
    [K in keyof T]: number;
  }

  type ExtraMeshOptions = {
    castShadow?: boolean;
    receiveShadow?: boolean;
    frustumCulled?: boolean;
    matrixAutoUpdate?: boolean;
    matrixWorldAutoUpdate?: boolean;
    renderOrder?: number;
    visible?: boolean;
    instanceMatrixUsage?: Usage;
  };

  type TslFloat = ReturnType<typeof float>;
  type TslNumber = number | TslFloat;
}

export {};
