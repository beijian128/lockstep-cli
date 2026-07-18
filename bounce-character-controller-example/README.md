[![repo](https://img.shields.io/badge/codeberg-repo-7d48ff?logo=codeberg&logoColor=ff7d48)](https://codeberg.org/perplexdotgg/bounce-character-controller-example)
[![license](https://img.shields.io/npm/l/@perplexdotgg/bounce.svg?color=7d48ff)](http://codeberg.org/perplexdotgg/bounce-character-controller-example/src/branch/main/LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-7d48ff.svg)](https://codeberg.org/perplexdotgg/bounce-character-controller-example/pulls)

# Bounce Character Controller Example

This is a small example / template that combines the following:
- [Bounce](https://codeberg.org/perplexdotgg/bounce) - Physics engine
- [Bounce Character Controller](https://codeberg.org/perplexdotgg/bounce-character-controller) - Reference character controller built for Bounce
- [Threejs](https://github.com/mrdoob/three.js/) - 3D rendering library
- [Vite](https://vitejs.dev/) - Build tool

This project is a basic Typescript implementation of a character controller created for the [Bounce](https://codeberg.org/perplexdotgg/bounce) physics library.

<img src="./animated.gif" style="max-width: 100%; max-height: 100%;" />

WASD or arrow keys for movement, space for jump, mouse for turning left/right, click anywhere for pointer lock

Only basic keyboard + mouse controls are implemented in this demo. Minimal abstractions are used in this implementation around syncing the Threejs meshes and rendering them.

The main 'app' code is in [src/scene.ts](src/scene.ts). The bulk of the character controller code is contained in the [Bounce Character Controller package](https://codeberg.org/perplexdotgg/bounce-character-controller), this is just a simple demo wrapper.

If you do not need a character controller, the [simple bounce example repo](https://codeberg.org/perplexdotgg/bounce-simple-example) might be a better basic template and reference for using Bounce, as it is simpler.


## CLI Commands

Installation

```bash
npm install
```

Run dev mode

```bash
npm run dev
```

Build

```bash
npm run build
```

Preview build (build first!)

```bash
npm run preview
```
