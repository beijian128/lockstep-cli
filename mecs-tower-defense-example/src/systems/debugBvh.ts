import { BoxGeometry, DynamicDrawUsage, InstancedMesh, MeshBasicNodeMaterial, Object3D } from 'three/webgpu';
import { physicsWorld } from './physics';
import { gui, scene } from './render';

const instancedMesh = new InstancedMesh(
  new BoxGeometry(1, 1, 1),
  new MeshBasicNodeMaterial({ color: 0xff0000, transparent: true, wireframe: true, depthTest: false }),
  1000,
);

instancedMesh.instanceMatrix.setUsage(DynamicDrawUsage);
instancedMesh.frustumCulled = false;

scene.add(instancedMesh);

const obj = new Object3D();

let showBvhDebug = false;

function update() {
  if (!showBvhDebug) {
    instancedMesh.visible = false;
    return;
  }

  let count = 0;
  const bvhTree = physicsWorld.broadphase.dynamicTree;
  for (const node of bvhTree.nodes) {
    obj.position.copy(node.computedBounds.centroid);
    obj.scale.set(
      node.computedBounds.max.x - node.computedBounds.min.x,
      node.computedBounds.max.y - node.computedBounds.min.y,
      node.computedBounds.max.z - node.computedBounds.min.z,
    );
    obj.updateMatrix();
    instancedMesh.setMatrixAt(count, obj.matrix);
    count++;
  }
  instancedMesh.count = count;
  instancedMesh.instanceMatrix.needsUpdate = true;
  instancedMesh.visible = (count > 0);
}

gui.addFolder('Debug BVH').add({ show: false }, 'show').onChange((value) => {
  showBvhDebug = value;
});


const debugBvhSystem = {
  update,
};

export default debugBvhSystem;
