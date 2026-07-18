[![repo](https://img.shields.io/badge/codeberg-repo-7d48ff?logo=codeberg&logoColor=ff7d48)](https://codeberg.org/perplexdotgg/bounce-simple-example)
[![license](https://img.shields.io/npm/l/@perplexdotgg/bounce.svg?color=7d48ff)](http://codeberg.org/perplexdotgg/bounce-simple-example/src/branch/main/LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-7d48ff.svg)](https://codeberg.org/perplexdotgg/bounce-simple-example/pulls)

# Simple Bounce Example

Initially started from the [Three.js + Vite + TypeScript starter](https://github.com/pachoclo/vite-threejs-ts-template) template, this example project has the barebone basics for running a [Threejs](https://github.com/mrdoob/three.js/) scene with [Bounce](https://codeberg.org/perplexdotgg/bounce) physics.

A lot of features have been removed from the original template, just to make it easier to find the code relevant to physics, which is in [src/scene.ts](src/scene.ts).

Note: In a real project, you would typically use [instanced meshes](https://threejs.org/docs/#InstancedMesh) when rendering large numbers of the same geometry, to reduce your draw calls. However this was avoided here, again to keep this example simple.

<img src="./screenshot.png" style="max-width: 100%; max-height: 100%;" />

## CLI Commands

Installation

```bash
npm install
```

Run dev mode (starts local server at http://localhost:5173/)

```bash
npm run dev
```

Build

```bash
npm run build
```

Preview build (build first! starts local server at http://localhost:4173/)

```bash
npm run preview
```
