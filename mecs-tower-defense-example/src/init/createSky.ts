import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js';
import { PMREMGenerator, Scene } from 'three/webgpu';
import { sunPosition } from '../helpers/addEnvironmentToScene';
import { renderer, scene } from '../systems/render';
import { output, vec4 } from 'three/tsl';

const sky = new SkyMesh();
sky.scale.setScalar( 10000 );
scene.add( sky );

sky.turbidity.value = 10;
sky.rayleigh.value = 2;
sky.mieCoefficient.value = 0.005;
sky.mieDirectionalG.value = 0.8;

const pmremGenerator = new PMREMGenerator(renderer);
const sceneEnv = new Scene();

let renderTarget;

export default async function createSky() {

  sky.sunPosition.value.copy( sunPosition );
  sky.sunPosition.value.y *= .2;
  sky.sunPosition.value.normalize();

  sky.material.fog = false;
  sky.material.outputNode = vec4(output.rgb.mul(.4), 1)

  sceneEnv.add( sky );
  renderTarget = pmremGenerator.fromScene( sceneEnv );
  scene.add( sky );

  scene.environmentIntensity = 1;

  scene.environment = renderTarget.texture;

}