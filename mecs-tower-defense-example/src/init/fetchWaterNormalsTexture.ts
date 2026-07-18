import { Texture, TextureLoader } from 'three/webgpu';
import { loadingManager } from '../systems/render';

// this texture is from the threejs repo, for the water mesh
import texturePath from '../assets/waternormals.jpg?url';

export default function fetchWaterNormalsTexture(): Promise<Texture> {
  const textureLoader = new TextureLoader(loadingManager);

  return textureLoader.loadAsync( texturePath );
}
