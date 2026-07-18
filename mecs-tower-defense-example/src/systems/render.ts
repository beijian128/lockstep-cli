import { Inspector } from 'three/addons/inspector/Inspector.js';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { acesFilmicToneMapping, agxToneMapping, cineonToneMapping, float, pass, reinhardToneMapping, renderOutput } from 'three/tsl';
import { LoadingManager, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PostProcessing, Scene, WebGPURenderer } from 'three/webgpu';
import addEnvironmentToScene from '../helpers/addEnvironmentToScene';
import { resizeRendererToDisplaySize } from '../helpers/responsiveness';

export const renderer = new WebGPURenderer({
  antialias: true,
  canvas: document.getElementById('canvas') as HTMLCanvasElement,
});

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setClearColor(0xcce0ff);

export const loadingManager = new LoadingManager();
export const canvas = document.getElementById(`canvas`)! as HTMLCanvasElement;
export const camera = new PerspectiveCamera(75, canvas.clientWidth / canvas.clientHeight, 0.1, 2000);

export const scene = new Scene();


// Inspector

const inspector = new Inspector();

renderer.inspector = inspector;

// prevent pointer events on the inspector from reaching the canvas underneath,
// so the camera doesn't move when interacting with the GUI
inspector.domElement.addEventListener('pointerdown', (e: PointerEvent) => e.stopPropagation());
inspector.domElement.addEventListener('pointerup', (e: PointerEvent) => e.stopPropagation());


export const gui = inspector.createParameters('Collapse of the Colorless Colluders');

// start hidden
// @ts-ignore
gui.close();


const aboutModal = document.getElementById('aboutModal')!;
const aboutModalOverlay = document.getElementById('aboutModalOverlay')!;

gui.addFolder('About / Source Code').add({ show: false }, 'show').onChange((value) => {
  aboutModal.style.display = value ? 'block' : 'none';
  aboutModalOverlay.style.display = value ? 'block' : 'none';
});

function hideAboutModal() {
  // i'm not sure there's a better way, but this works for now
  // @ts-ignore
  gui.paramList.children[0].children[0].itemRow.click();
}

aboutModal.addEventListener('click', hideAboutModal);
aboutModalOverlay.addEventListener('click', hideAboutModal);


// Post Processing

const postProcessing = new PostProcessing(renderer);

const scenePass = pass(scene, camera);
const outputPass = renderOutput(scenePass);
const scenePassColor = scenePass.getTextureNode('output');


const bloomPass = bloom( scenePassColor );
bloomPass.threshold.value = .9;
bloomPass.strength.value = .07;
bloomPass.radius.value = .5;


// postProcessing.outputNode = acesFilmicToneMapping( outputPass.add(bloomPass), float(.9) );
postProcessing.outputNode = outputPass.add(bloomPass);

addEnvironmentToScene(scene);

let postProcessingEnabled = true;

gui.addFolder('Postprocessing').add({ enabled: true }, 'enabled').onChange((value) => {
  postProcessingEnabled = value;
});

function update() {
  if (postProcessingEnabled) {
    postProcessing.render();
  } else {
    renderer.render(scene, camera);
  }
}

async function initAsync() {
  await renderer.init();

  window.addEventListener('resize', onResize, false);

  onResize();

  return renderer;
}

const pixelRatio = 1;

function onResize() {
  if (resizeRendererToDisplaySize(renderer, pixelRatio)) {
    const canvas = renderer.domElement;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
}


const renderSystem = {
  initAsync,
  renderer,
  update,
};

export default renderSystem;
