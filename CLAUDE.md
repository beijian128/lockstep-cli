# CLAUDE.md

## What this workspace is

This is a local copy of the **Bounce** physics engine ecosystem by [perplex.gg](https://perplex.gg). Bounce is a fast, **deterministic** 3D physics library written in pure TypeScript (no WebAssembly) — designed for multiplayer lockstep/rollback games.

The workspace contains the engine source, two npm packages, and three example projects.

## Project layout

```
lockstop-client/
├── bounce/                              # Engine source (MIT, v1.9.0, ~14K lines TS)
│   ├── docs/documentation.md            # ★ Full API reference (the primary doc)
│   ├── src/index.ts                     # Public exports
│   ├── src/world.ts                     # World class (simulation container)
│   ├── src/types.ts                     # Core type definitions
│   ├── src/helpers.ts                   # Utility helpers
│   └── tests/                           # Vitest test suite
│
├── bounce-character-controller/         # npm: @perplexdotgg/bounce-character-controller (v0.3.0)
│   ├── src/index.ts                     # CharacterController class
│   └── tests/core.test.ts
│
├── bounce-simple-example/               # Simple demo: balls + table + Suzanne mesh
│   ├── src/scene.ts                     # Main entry — Bounce + Three.js sync loop
│   ├── API.md                           # Chinese-translated API reference (supplemental)
│   └── package.json                     # Deps: bounce ^1.6.0, three ^0.182
│
├── bounce-character-controller-example/ # Playable demo: WASD character + stairs
│   ├── src/scene.ts                     # Character controller integration
│   └── package.json                     # Deps: bounce ^1.6.0, bounce-cc ^0.3.0
│
├── bounce-lockstep-example/             # Multiplayer lockstep demo: matchmaking + frame sync
│   ├── src/scene.ts                     # Main entry: matchmaking UI, render loop, camera
│   ├── src/network.ts                   # WebSocket wire format (JSON tags 1–6)
│   ├── src/game.ts                      # GamePhase FSM, FrameSync consumer, state hash
│   ├── src/player-manager.ts            # Multi-player capsule bodies + meshes
│   ├── src/world-builder.ts             # Physics scene (ground + obstacles with shape metadata)
│   ├── src/renderer.ts                  # Three.js renderer, camera, lights
│   ├── src/input.ts                     # WASD + Space keyboard capture
│   └── package.json                     # Deps: bounce ^1.9.0, bounce-cc ^0.3.0, three ^0.182
│
└── mecs-tower-defense-example/          # Advanced: tower defense using MECS ECS
    ├── src/gameLoop.ts                  # Game loop with dependency graph
    └── package.json                     # Deps: bounce ^1.7.0, mecs ^0.5.1, camera-controls
```

## Key commands (run from each sub-project directory)

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server (typically localhost:5173)
npm run build        # Production build
npm run test         # Run tests (bounce and bounce-character-controller only)
```

**Port conflicts:** The example projects default to port 5173. If already in use:
```bash
npx vite --port 3000
```
Or kill the occupying process:
```bash
netstat -ano | grep 5173
cmd //c "taskkill /PID <PID> /F"    # in Git Bash, note double slashes
```

**Git Bash path gotcha:** Use Unix-style paths in Git Bash:
```bash
cd ~/Desktop/github/lockstop-client/bounce-simple-example   # correct
# NOT: cd C:\Users\97605\Desktop\...                         # wrong in Git Bash
```

## Technology stack (all sub-projects)

- **Language:** TypeScript (strict), ESM modules (`"type": "module"`)
- **Build:** Vite (v7–v8 depending on sub-project)
- **Physics:** `@perplexdotgg/bounce` (pure TS, v1.6–1.9)
- **Rendering:** Three.js v0.182
- **Testing:** Vitest (engine + character controller only)
- **3D model loading:** GLTF + Draco compression (example projects)
- **ECS:** `@perplexdotgg/mecs` (tower defense only)

## Core Bounce concepts (for answering API questions)

Bounce is deterministic — same inputs on any IEEE 754-compliant platform produce identical results. The API centers on these primitives:

- **World** — simulation container. Created with `new World({ gravity, ... })`. Two step methods: `takeOneStep(dt?)` (exact single step, preferred for determinism) and `advanceTime(dt, total?)` (accumulator-based, for variable frame rate).
- **Shape** — collision geometry. Factory methods on World: `createSphere()`, `createBox()`, `createCapsule()`, `createCylinder()`, `createConvexHull()`, `createTriangleMesh()`, `createHeightMap()`, `createCompoundShape()`. Shapes can be shared across bodies.
- **Body** — physical object. Three types: `Dynamic` (forces + collisions), `Kinematic` (user-controlled, participates in collisions), `Static` (immovable). Created via `world.createDynamicBody()`, etc.
- **Body.commitChanges()** — must be called after directly mutating body/shape properties (position, dimensions, etc.) for changes to take effect.
- **Vec3/Quat input shorthand** — accept plain objects `{x,y,z}`, arrays `[x,y,z]`, or class instances. Arrays with 3 elements = euler angles for orientation; 4 elements = quaternion.
- **Serialization** — `world.toArray(buffer)` / `world.fromArray(buffer)` for full state; `world.dynamicBodies.toArray()` for rollback snapshots; `body.toArray(arr)` for single body.
- **Scene queries** — `intersectShape()` (overlap), `castRay()` (raycast), `castShape()` (sweep).
- **Constraints** — `PointConstraint`, `DistanceConstraint` (with spring), `FixedConstraint`, `HingeConstraint` (with limits + motor).
- **Collision filtering** — `CollisionFilter.createBitFlags()` returns bitmask constants for `belongsToGroups` / `collidesWithGroups`.

## Determinism caveats

1. Use `takeOneStep()` with identical `dt` across all clients — never pass variable frame delta.
2. Avoid `Math.sin/cos/tan` in physics-related logic (Bounce handles it internally).
3. Floating-point addition is non-associative — keep operation order identical.
4. Use serialization (`.toArray()/.fromArray()`) for snapshot/rollback.

## When the user asks about Bounce

- The primary API doc is at `bounce/docs/documentation.md` (in this workspace).
- The Chinese-translated reference is at `bounce-simple-example/API.md`.
- For usage patterns, check `bounce-simple-example/src/scene.ts` (basic sync), `bounce-character-controller-example/src/scene.ts` (character + input), `mecs-tower-defense-example/src/gameLoop.ts` (ECS integration).
- The engine source is readable TypeScript in `bounce/src/` — useful for understanding internals.
- Official upstream: https://codeberg.org/perplexdotgg/bounce
- npm: `@perplexdotgg/bounce` (MIT, v1.9.0)

## Lockstep example (`bounce-lockstep-example`)

A multiplayer lockstep frame-sync demo. Two clients matchmake through a Go relay server, then step identical deterministic simulations from server-broadcasted inputs.

### Architecture

```
[Client A] ──MatchmakingRequest──▶                ┌─────────────────────┐
[Client B] ──MatchmakingRequest──▶                │   Relay Server      │
                                                   │   (:8080, Go)       │
[Client A] ◀──MatchmakingStarted──                │                     │
[Client B] ◀──MatchmakingStarted──                │  1Hz matchmaking    │
                                                   │  30Hz tick loop     │
[Both]     ◀──JoinResponse───────                 │  Hash validation    │
[Both]     ◀──GameStart──────────                 └─────────────────────┘
[Both]     ◀══FrameInput (30Hz)══
[Both]     ──PlayerInput (on change)──▶
[Both]     ──StateHash (every 300 ticks)──▶
```

### Key design decisions

- **Server-driven stepping**: clients only step when `FrameInput` arrives — no prediction, no rollback
- **Matchmaking queue**: click button → `MatchmakingRequest` (tag 5) → server matches ≥2 players → `GameStart`
- **Camera-relative input**: raw WASD is rotated by `azimuthalAngleDamped` before sending, so W = "away from camera"
- **Obstacle shape metadata**: `world-builder.ts` exports per-obstacle `shapeType` + dimensions so `scene.ts` renders matching geometries (cylinder → `CylinderGeometry`, box → `BoxGeometry` with real dimensions)
- **State hash**: FNV-1a over all player body positions + velocities, validated by server every 300 ticks

### Wire protocol

```
[4-byte LE length][1-byte type tag][JSON UTF-8]
```

| Tag | Direction | Message | Purpose |
|-----|-----------|---------|---------|
| 2 | C→S | PlayerInput | WASD + jump |
| 3 | C→S | StateHash | Determinism check |
| 5 | C→S | MatchmakingRequest | Enter queue |
| 1 | S→C | JoinResponse | Assigned playerId |
| 2 | S→C | GameStart | seed, players, countdown |
| 3 | S→C | FrameInput | 30Hz input relay |
| 4 | S→C | GameOver | Winner info |
| 5 | S→C | PlayerEliminated | Disconnect notification |
| 6 | S→C | MatchmakingStarted | Queue confirmation |

### Game state machine

```
Idle → Connecting → Connected → Matching → Countdown → Playing → Over
```

- `Connected` — WebSocket open, "Start Matchmaking" button shown
- `Matching` — request sent, waiting for server to pair
- `Playing` — consuming FrameInput, stepping simulation

### File responsibilities

| File | Role |
|------|------|
| `scene.ts` | Entry point: init modules, matchmaking UI, render loop, camera, input rotation |
| `network.ts` | `connectServer`, `parseServerMessage`, `sendMatchmakingRequest`, `sendPlayerInput`, `sendStateHash` — all wire format handling |
| `game.ts` | `GamePhase` enum, `GameState` (FSM with `handleMessage`), `FrameSync` (queues + consumes frames), `computeStateHash` (FNV-1a) |
| `player-manager.ts` | `PlayerManager` — Map-based capsule body + mesh + CharacterController per player |
| `world-builder.ts` | `createPhysicsWorld`, `createSceneObjects` — returns `{ groundBody, obstacleInfos[] }` with shape metadata |
| `renderer.ts` | `initRenderer`, `initLights`, `initGroundMesh` |
| `input.ts` | `InputCapture` class — `getMoveX()`, `getMoveY()`, `getJump()`, `isActive()` |
| `style.css` | Debug overlay (#0f0 monospace), matchmaking button (green, centered, hover darkens) |

### Running the full stack

```bash
# Terminal 1 — relay server
cd ~/Desktop/github/lockstep-server && go run main.go

# Terminal 2 — client dev server
cd ~/Desktop/github/lockstop-client/bounce-lockstep-example && npm run dev

# Open two browser tabs to http://localhost:5173
# Click "Start Matchmaking" in each tab
```

### Relay server (`../lockstep-server`)

Go server at `C:\Users\97605\Desktop\github\lockstep-server`. Key packages:

| Package | Role |
|---------|------|
| `session/` | WebSocket upgrade, send/receive, heartbeat |
| `room/` | Room lifecycle (waiting→playing→over), disconnect timeout, validator |
| `room/manager.go` | Room registry (create, get by ID) |
| `room/validator.go` | Collects state hashes, compares across players, logs divergences |
| `dispatch/` | Player registry, input collection, frame broadcast |
| `tick/` | 30Hz tick loop |
| `matchmaking/` | Thread-safe queue: `Enqueue`, `DequeueN`, `Remove` |
| `protocol/` | Message types (.proto + .pb.go + jsonwire.go for JSON codec) |

Main loop in `main.go`:
- `matchmakingTick()` — 1Hz goroutine, dequeues ≥2 players, creates room, sends `JoinResponse` + `GameStart`
- `handleWebSocket()` — routes `MatchmakingRequest` to queue, `PlayerInput` to room dispatch, `StateHash` to validator
