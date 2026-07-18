import type { ServerMessage, PlayerInputData } from './network.js';
import type { World } from '@perplexdotgg/bounce';
import { PlayerManager } from './player-manager.js';

export enum GamePhase {
  Idle = 'Idle',
  Connecting = 'Connecting',
  Connected = 'Connected',
  Matching = 'Matching',
  Countdown = 'Countdown',
  Playing = 'Playing',
  Over = 'Over',
}

const TIME_STEP = 1 / 30;

export class GameState {
  phase: GamePhase = GamePhase.Idle;
  randomSeed: number = 0;
  countdownRemaining: number = 0;
  localPlayerId: number = 0;

  handleMessage(msg: ServerMessage): GamePhase {
    switch (msg.type) {
      case 'MatchmakingStarted':
        this.phase = GamePhase.Matching;
        break;
      case 'JoinResponse':
        this.localPlayerId = msg.playerId;
        break;
      case 'GameStart':
        this.randomSeed = msg.randomSeed;
        this.countdownRemaining = msg.startTick;
        this.phase = this.countdownRemaining > 0 ? GamePhase.Countdown : GamePhase.Playing;
        break;
      case 'FrameInput':
        if (this.phase === GamePhase.Countdown) {
          this.phase = GamePhase.Playing;
        }
        break;
      case 'GameOver':
        this.phase = GamePhase.Over;
        break;
      case 'PlayerEliminated':
        break;
    }
    return this.phase;
  }
}

export class FrameSync {
  private _queue: { tick: number; players: PlayerInputData[] }[] = [];

  enqueue(tick: number, players: PlayerInputData[]): void {
    this._queue.push({ tick, players });
  }

  queueLength(): number {
    return this._queue.length;
  }

  /**
   * Consume ALL queued frames. Called once per render frame.
   * Each frame: step world, update all character controllers.
   */
  consumeAll(
    world: World,
    playerManager: PlayerManager,
    _localPlayerId: number,
  ): number {
    let consumed = 0;
    while (this._queue.length > 0) {
      const frame = this._queue.shift()!;
      consumed++;

      for (const input of frame.players) {
        const controller = playerManager.getController(input.playerId);
        if (controller) {
          controller.setTargetMovement(input.moveX, input.moveY, input.jump);
          controller.update(TIME_STEP);
        }
      }

      world.takeOneStep(TIME_STEP);
    }
    return consumed;
  }
}

/**
 * Compute a simple FNV-1a hash of all player character state.
 */
export function computeStateHash(
  _world: World,
  playerManager: PlayerManager,
  tick: number,
): number {
  let hash = 2166136261 >>> 0; // FNV offset basis

  // Hash tick
  hash = fnv1a(hash, tick);

  for (const id of playerManager.allPlayerIds().sort()) {
    const body = playerManager.getBody(id);
    if (!body) continue;

    hash = fnv1a(hash, id);
    // Position
    hash = fnv1a(hash, body.position.x);
    hash = fnv1a(hash, body.position.y);
    hash = fnv1a(hash, body.position.z);
    // Velocity
    hash = fnv1a(hash, body.linearVelocity.x);
    hash = fnv1a(hash, body.linearVelocity.y);
    hash = fnv1a(hash, body.linearVelocity.z);
  }

  return hash >>> 0;
}

function fnv1a(hash: number, value: number): number {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, value, true);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < 4; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
