[![repo](https://img.shields.io/badge/codeberg-repo-7d48ff?logo=codeberg&logoColor=ff7d48)](https://codeberg.org/perplexdotgg/mecs-tower-defense-example)
[![license](https://img.shields.io/npm/l/@perplexdotgg/bounce.svg?color=7d48ff)](http://codeberg.org/perplexdotgg/mecs-tower-defense-example/src/branch/main/LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-7d48ff.svg)](https://codeberg.org/perplexdotgg/mecs-tower-defense-example/pulls)

# MECS Tower Defense Example
## "Collapse of the Colorless Colluders"

This is the full source for a sizeable template project that has a tower defense mini-simulation implemented in TypeScript. Primarily uses:
- [MECS](https://codeberg.org/perplexdotgg/mecs) - ECS library built on top of [Monomorph](https://codeberg.org/perplexdotgg/monomorph) (object pooling and performance library)
- [Threejs](https://github.com/mrdoob/three.js/) for rendering, using TSL for shaders and WebGPU by default
- [Bounce](https://codeberg.org/perplexdotgg/bounce) as the physics engine, currently used for fast spatial queries (dynamic objects will be added soon))
- [Vite](https://vitejs.dev/) as the build tool

This repo includes all the 3D models and assets used (created using [Blender 5.0.1](https://www.blender.org/)). The original code is all available under the [MIT license](./LICENSE). All the 3D assets are original creations made for this project, and are hereby available under the [CC0](https://creativecommons.org/public-domain/cc0/) license.

<img src="./ccc1.jpg" style="max-width: 100%; max-height: 100%;" />
<img src="./ccc2.jpg" style="max-width: 100%; max-height: 100%;" />

Live link: [https://perplex.gg/ccc/](https://perplex.gg/ccc/)

Control with mouse or touch, and you can also use WASD or arrow keys for fly movement

### Features
- Tower defense simulation with turrets that track and shoot lasers or homing projectiles at incoming enemies
- ECS architecture using MECS, with (mostly) clean abstractions for systems and components
- Instanced rendering for the turrets, the orange guys, projectiles, etc, with clean abstractions for uniforms and per-entity attributes
- Ability to control the time scale (i.e. can slow down or speed up time)
- Debugging views for the dynamic AABB tree used for spatial queries, and for turret ranges
- Health bars (they currently use CPU for billboarding math, implementation to be improved soon to use vertex shaders)
- Bloom postprocessing effect, water effect, etc from Threejs addons
- Easy to remix, easy for AI tools to understand

### Coming soon
- Particle effects for explosions, projectile trails, etc.
- Dynamic physics for destroyed orange guys (probably in a branch to show what is involved)
- More documentation and/or guide
- What else would you like to see? Feel free to open an issue, pull request or discussion!

## Main Files

- [index.html](./index.html) - minimal HTML file that creates the canvas and loads the bundled JS (vite injects assets and other stuff automatically during build)
- [src/initDependencyGraph.ts](./src/initDependencyGraph.ts) - loads all the async dependencies in the correct order, e.g. loads GLTF before creating the instanced meshes
- [src/gameLoop.ts](./src/gameLoop.ts) - main game loop that runs on every frame. this mainly calls the systems (in `src/systems`) in the correct order
- [src/entities/Entity.ts](./src/entities/Entity.ts) - main Entity class that defines all the components and queries available on entities
- [src/init/createInstancedMeshes.ts](./src/init/createInstancedMeshes.ts) - `instancedMeshCombos` defines all the instanced meshes used and makes it easy to add new geometry/material combos. The type system ensures that only valid keys can be used when creating entities, based on this mapping.
- [src/init/createSprites.ts](./src/init/createSprites.ts) - defines all the sprites available for the particle system.
- [src/init/createStartGameEntities.ts](./src/init/createStartGameEntities.ts) - creates all the entities that exist at the start of the game, including turrets and waypoints
- [src/systems/spawner.ts](./src/systems/spawner.ts) - the simple system that spawns the orange guys at a regular interval
- [src/systems/render.ts](./src/systems/render.ts) - where the renderer, scene and camera are created

## CLI Commands

Install dependencies

```bash
npm install
```

Run dev mode. URL: http://localhost:5173/

```bash
npm run dev
```

Build (builds & bundles inside /dist)

```bash
npm run build
```

Preview build (build first!) - URL: http://localhost:4173/

```bash
npm run preview
```
