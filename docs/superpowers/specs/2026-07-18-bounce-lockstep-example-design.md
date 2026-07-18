# Bounce Lockstep Example — Design Doc

## Overview

A multiplayer lockstep (frame-sync) character control demo using the Bounce physics engine and a Go relay server. Two clients connect via matchmaking, the server broadcasts inputs at 30Hz, and each client steps an identical deterministic simulation.

This is the fourth example in the workspace, alongside:
- `bounce-simple-example` — basic physics demo
- `bounce-character-controller-example` — single-player character controller
- `mecs-tower-defense-example` — ECS integration

## Server

Located at `../lockstep-server` (Go, :8080). The server does NOT run a game simulation — it only relays inputs, manages the matchmaking queue, creates rooms, and validates state hashes.

### Matchmaking flow

```
Client A click "Start Matchmaking" → MatchmakingRequest → server enqueues → MatchmakingStarted
Client B click "Start Matchmaking" → MatchmakingRequest → server enqueues → MatchmakingStarted
Server 1Hz tick sees queue ≥ 2 → dequeues 2 → creates room → sends JoinResponse to each → broadcasts GameStart
30Hz tick loop begins — broadcasts FrameInput every tick
```

### Protocol (JSON wire format)

All communication is WebSocket binary messages:

```
[4-byte LE length][1-byte type tag][JSON UTF-8]
```

| Direction | Type Tag | Message | Fields |
|-----------|----------|---------|--------|
| C→S | 2 | PlayerInput | playerId, tick, moveX, moveY, jump, useSkill |
| C→S | 3 | StateHash | tick, hash |
| C→S | 5 | MatchmakingRequest | playerName, shapeType |
| S→C | 1 | JoinResponse | success, playerId |
| S→C | 2 | GameStart | randomSeed, startTick, players[] |
| S→C | 3 | FrameInput | tick, players[] |
| S→C | 4 | GameOver | winnerId, winnerName |
| S→C | 5 | PlayerEliminated | playerId |
| S→C | 6 | MatchmakingStarted | status |

Type tags 1 (JoinRequest) and 4 (Heartbeat) on the client side are unused — the server sends WebSocket pings for keepalive, and matchmaking replaces direct room joining.

## Client Architecture

### Project layout

```
bounce-lockstep-example/
├── package.json
├── index.html
├── vite.config.js
├── tsconfig.json
├── src/
│   ├── scene.ts              # Main entry: init, render loop, matchmaking UI, camera
│   ├── network.ts            # WebSocket connection + wire format encode/decode
│   ├── game.ts               # Game state machine + frame-sync consumer + state hash
│   ├── input.ts              # Local keyboard input capture (WASD + Space)
│   ├── renderer.ts           # Three.js renderer, camera, scene setup
│   ├── world-builder.ts      # Physics scene creation (ground + obstacles with shape metadata)
│   ├── player-manager.ts     # Multi-player body + mesh + controller management
│   ├── helpers/
│   │   ├── responsiveness.ts # Canvas resize handler
│   │   └── decayTo.ts        # Exponential decay utility
│   └── style.css
```

### Game state machine

```
Idle → Connecting → Connected → Matching → Countdown → Playing → Over
```

- **Idle**: initial state, no connection
- **Connecting**: WebSocket handshake in progress
- **Connected**: WebSocket open, "Start Matchmaking" button visible
- **Matching**: `MatchmakingRequest` sent, waiting for opponent
- **Countdown**: `GameStart` received with `startTick > 0`
- **Playing**: receiving `FrameInput`, stepping simulation
- **Over**: received `GameOver`

### Frame-sync strategy: server-driven stepping

No prediction, no rollback. The client:

1. Captures WASD input at ~60fps, sends `PlayerInput` on every change
2. Receives `FrameInput` at 30Hz from server, enqueues in `FrameSync`
3. Each render frame consumes ALL queued `FrameInput` entries:
   - For each frame: apply input to each player's `CharacterController` via `setTargetMovement()` + `update(1/30)`
   - Call `world.takeOneStep(1/30)`
4. Sync body positions to Three.js meshes, render

### Camera-relative input

WASD raw input is world-axis (W = +Z, D = +X). Before sending, the input vector is rotated by the camera's azimuthal angle so that W always moves the character away from the camera (the direction the player sees as "forward"), A/D strafe left/right.

Taken from `bounce-character-controller-example`:
```ts
const cameraAngle = Math.atan2(body.x - camX, camZ - body.z);
const rotX = moveX * cos(cameraAngle) + moveY * sin(cameraAngle);
const rotY = moveX * sin(cameraAngle) - moveY * cos(cameraAngle);
```

### Determinism

Bounce is deterministic by design. To maintain it:
- Use `world.takeOneStep(1/30)` with identical dt everywhere
- All clients initialize the world identically from `randomSeed` in `GameStart`
- No `Math.random()` or `Date.now()` in physics-related logic
- Input is the ONLY external input to the simulation

### Collision groups

Player character bodies use `belongsToGroups: NoneFlag, collidesWithGroups: NoneFlag` — players don't collide with each other. They DO collide with the environment (ground, obstacles) via the CharacterController's built-in collision detection.

### Scene

- Large flat ground plane (30×30)
- Obstacles with matched visual + physics representations:
  - Box pillars (1×3×1)
  - Cylinders (radius 0.5, height 4) — rendered with `CylinderGeometry`
  - Stepped platforms (3×0.2×1.5) — 8 ascending steps
- Each player: capsule shape (radius 0.4, height 0.9 + 2×radius = 1.7 total)
- Distinct color per player (golden-angle hue distribution)
- Third-person camera following local player, pointer-lock mouse rotation
- Directional + ambient lighting with shadow maps

`world-builder.ts` returns per-obstacle metadata (`shapeType`, `width`, `height`, `depth`) so `scene.ts` can create matching Three.js geometries instead of using a single hardcoded box for everything.

### State hash validation

Every 300 ticks (10 seconds), compute an FNV-1a hash from all player kinematic body positions and velocities, and send to the server. The server compares hashes across players and logs divergences.

### Player identification

Each player sends a name (hardcoded `"Player"` in the demo) in the `MatchmakingRequest`. The server assigns `playerId` in `JoinResponse`. Colors are derived from `playerId` via golden-angle hue.

## Dependencies

```json
{
  "dependencies": {
    "three": "^0.182.0",
    "@perplexdotgg/bounce": "^1.9.0",
    "@perplexdotgg/bounce-character-controller": "^0.3.0"
  },
  "devDependencies": {
    "@types/three": "^0.182.0",
    "typescript": "^5.9.3",
    "vite": "^7.2.4"
  }
}
```

No additional runtime dependencies — WebSocket is native, wire format is hand-rolled.

## Out of scope

- Player-vs-player physics collision
- Skills or combat mechanics
- Prediction/rollback
- Protobuf wire format support
- Mobile/touch input
- Reconnection after disconnect
- Persistent player names (hardcoded "Player")
