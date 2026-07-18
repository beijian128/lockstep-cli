import { AmbientLight, DirectionalLight, Fog, PointLight, Scene, Vector3 } from 'three/webgpu';

export const sunPosition = new Vector3(-218, 68, -20.5)

export default function addEnvironmentToScene(scene: Scene) {

  const sunLight = new DirectionalLight(0xffeeaa, 1.5);
  sunLight.castShadow = true;
  sunLight.shadow.normalBias = 0.5;
  sunLight.shadow.bias = 0.002;
  sunLight.shadow.radius = 7;
  sunLight.shadow.camera.near = 150;
  sunLight.shadow.camera.far = 500;
  sunLight.shadow.camera.left = 120;
  sunLight.shadow.camera.right = -140;
  sunLight.shadow.camera.top = 120;
  sunLight.shadow.camera.bottom = -37;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.position.copy(sunPosition);
  scene.add(sunLight);

  // const cameraHelper = new CameraHelper(sunLight.shadow.camera);
  // (cameraHelper.material as Material).transparent = true;
  // (cameraHelper.material as Material).depthTest = false;
  // cameraHelper.update();
  // scene.add(cameraHelper);


  const waterBounceLight = new DirectionalLight(0x88aaff, .6);
  waterBounceLight.castShadow = false;
  waterBounceLight.position.set(-43.7, 13.6, 4.1);
  scene.add(waterBounceLight);

  const baseLight = new PointLight(0x64aa77, 1, 0, .5);
  baseLight.castShadow = false;
  baseLight.position.set(32, 55, -72);
  scene.add(baseLight);


  const ambientLight = new AmbientLight(0xffeeaa, 0.4);
  scene.add(ambientLight);

  const fog = new Fog(0x6f4c48, 20, 700);
  scene.fog = fog;

}