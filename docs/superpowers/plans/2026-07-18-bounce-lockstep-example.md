# Bounce Lockstep Example — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a multiplayer lockstep character-control demo that connects to the lockstep-server relay via matchmaking, steps physics deterministically from server-broadcasted inputs, and renders multiple capsule characters in a shared scene.

**Architecture:** Server-driven lockstep with matchmaking queue. Clients click a "Start Matchmaking" button, the server batches queued players into rooms, then broadcasts `FrameInput` at 30 Hz. Each client enqueues frames and consumes them each render tick by calling `world.takeOneStep(1/30)` and `character.update(1/30)`. No prediction, no rollback. WASD input is rotated by camera angle before sending so W always moves "away from camera."

**Tech Stack:** TypeScript (strict), Vite v7, Three.js v0.182, @perplexdotgg/bounce v1.9, @perplexdotgg/bounce-character-controller v0.3, native WebSocket.

## Global Constraints

- Bounce v1.9.0 for physics, `takeOneStep(1/30)` for deterministic stepping.
- All simulation initialization keyed off `randomSeed` from `GameStart` — no `Math.random()` in physics code.
- WebSocket JSON wire format: `[4-byte LE length][1-byte type tag][JSON UTF-8]` — hand-rolled, no protobuf.
- Server at `localhost:8080`, path `/ws?format=json`.
- Kinematic character bodies with `belongsToGroups: NoneFlag, collidesWithGroups: NoneFlag`.
- One `World` per client, no sharing.
- Camera-relative movement: W always moves character away from camera (input rotated by `azimuthalAngleDamped`).
- Obstacle rendering matches physics shapes exactly (cylinder → CylinderGeometry, box → BoxGeometry with correct dimensions).

---

### Summary of implemented tasks

Tasks 1–12 are complete. The application builds, connects, matchmakes, steps, and renders correctly. See git log for details.

### Key deviations from original plan

| Area | Original Plan | Implemented |
|------|--------------|-------------|
| Room joining | `sendJoinRequest('demo-room', ...)` | Matchmaking queue: `sendMatchmakingRequest(ws, 'Player')` → `MatchmakingStarted` → `JoinResponse` → `GameStart` |
| GamePhase | `Joined` state after `JoinResponse` | `Connected` → `Matching` (after button click) → transitions kept internal |
| sendJoinRequest | Exported function | Removed; replaced by `sendMatchmakingRequest` |
| Protocol tags C→S | Tag 1 = JoinRequest | Tag 1 unused; Tag 5 = MatchmakingRequest |
| Protocol tags S→C | 5 tags (1–5) | 6 tags (1–6), Tag 6 = MatchmakingStarted |
| Obstacle rendering | Single `BoxGeometry(1,3,1)` for all | Per-obstacle metadata: `shapeType`, dimensions → matching `CylinderGeometry`/`BoxGeometry` |
| Camera-relative input | None (raw world-axis WASD) | Input rotated by camera `azimuthalAngleDamped` before send |
| scene.ts variables | `groundMesh`, `obstacleMeshes`, `obstacleBodies` | None kept as module-level; obstacle rendering is inline in `onGameStart` |
| Matchmaking UI | Not in scope | Green "Start Matchmaking" button centered at bottom, hidden during gameplay |
| Client `scene.ts` imports | `Body` from bounce | Not imported (obstacle metadata replaces raw body access) |

### Files (final state)

```
bounce-lockstep-example/
├── package.json
├── tsconfig.json
├── vite.config.js
├── index.html
├── .claude/
│   └── launch.json
├── src/
│   ├── scene.ts              # ~290 lines
│   ├── network.ts            # ~150 lines
│   ├── game.ts               # ~130 lines
│   ├── input.ts              # ~30 lines
│   ├── world-builder.ts      # ~55 lines (SceneObjectInfo interface added)
│   ├── player-manager.ts     # ~120 lines
│   ├── renderer.ts           # ~70 lines
│   ├── helpers/
│   │   ├── responsiveness.ts
│   │   └── decayTo.ts
│   └── style.css             # debug overlay + matchmaking button styles
```

### Server note

The Go server at `../lockstep-server` handles the matchmaking queue, room lifecycle, and 30Hz tick loop. It uses the JSON wire format exclusively.
