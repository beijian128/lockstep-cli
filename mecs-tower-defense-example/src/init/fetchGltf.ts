import { DRACOLoader, GLTF, GLTFLoader } from 'three/examples/jsm/Addons.js';
import modelsPath from '../assets/models.glb?url';
import isDev from "../helpers/isDev";
import { loadingManager } from '../systems/render';

const assetPath = isDev ? './src/assets/' : './assets/';

export default function fetchGltf(): Promise<GLTF> {
  const gltfLoader = new GLTFLoader(loadingManager);
  const dracoLoader = new DRACOLoader(loadingManager);
  dracoLoader.setDecoderPath(assetPath);
  gltfLoader.setDRACOLoader(dracoLoader);

  return gltfLoader.loadAsync(modelsPath);
}
