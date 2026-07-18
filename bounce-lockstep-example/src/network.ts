// ----- Type tag constants -----
const CLIENT_TYPE_PLAYER_INPUT         = 2;
const CLIENT_TYPE_STATE_HASH           = 3;
const CLIENT_TYPE_MATCHMAKING_REQUEST  = 5;

const SERVER_TYPE_JOIN_RESPONSE        = 1;
const SERVER_TYPE_GAME_START           = 2;
const SERVER_TYPE_FRAME_INPUT          = 3;
const SERVER_TYPE_GAME_OVER            = 4;
const SERVER_TYPE_PLAYER_ELIMINATED    = 5;
const SERVER_TYPE_MATCHMAKING_STARTED  = 6;

// ----- Server message types (discriminated union) -----

export interface PlayerInfo {
  playerId: number;
  playerName: string;
  shapeType: number;
}

export interface PlayerInputData {
  playerId: number;
  tick: number;
  moveX: number;
  moveY: number;
  jump: boolean;
  useSkill: boolean;
}

export type ServerMessage =
  | { type: 'JoinResponse'; playerId: number }
  | { type: 'GameStart'; randomSeed: number; startTick: number; players: PlayerInfo[] }
  | { type: 'FrameInput'; tick: number; players: PlayerInputData[] }
  | { type: 'GameOver'; winnerId: number; winnerName: string }
  | { type: 'PlayerEliminated'; playerId: number }
  | { type: 'MatchmakingStarted'; status: string };

// ----- Wire format helpers -----

function encodeWire(typeTag: number, jsonPayload: string): ArrayBuffer {
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(jsonPayload);
  const totalLen = 1 + jsonBytes.length;
  const buf = new ArrayBuffer(4 + totalLen);
  const view = new DataView(buf);

  view.setUint32(0, totalLen, true);
  view.setUint8(4, typeTag);
  const out = new Uint8Array(buf);
  out.set(jsonBytes, 5);

  return buf;
}

function decodeInner(data: Uint8Array): ServerMessage | null {
  if (data.length < 2) return null;

  const typeTag = data[0];
  const jsonStr = new TextDecoder().decode(data.slice(1));

  try {
    const obj = JSON.parse(jsonStr);
    switch (typeTag) {
      case SERVER_TYPE_JOIN_RESPONSE:
        return { type: 'JoinResponse', playerId: obj.playerId as number };
      case SERVER_TYPE_GAME_START:
        return {
          type: 'GameStart',
          randomSeed: obj.randomSeed as number,
          startTick: obj.startTick as number,
          players: obj.players as PlayerInfo[],
        };
      case SERVER_TYPE_FRAME_INPUT:
        return {
          type: 'FrameInput',
          tick: obj.tick as number,
          players: (obj.players as PlayerInputData[]).map(p => ({
            playerId: p.playerId,
            tick: p.tick,
            moveX: p.moveX,
            moveY: p.moveY,
            jump: p.jump,
            useSkill: p.useSkill,
          })),
        };
      case SERVER_TYPE_GAME_OVER:
        return {
          type: 'GameOver',
          winnerId: obj.winnerId as number,
          winnerName: obj.winnerName as string,
        };
      case SERVER_TYPE_PLAYER_ELIMINATED:
        return { type: 'PlayerEliminated', playerId: obj.playerId as number };
      case SERVER_TYPE_MATCHMAKING_STARTED:
        return { type: 'MatchmakingStarted', status: obj.status as string };
      default:
        return null;
    }
  } catch {
    return null;
  }
}

// ----- Public API -----

export function connectServer(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => resolve(ws);
    ws.onerror = () => reject(new Error('WebSocket connection failed'));
  });
}

export function parseServerMessage(data: ArrayBuffer): ServerMessage | null {
  const full = new Uint8Array(data);
  if (full.length < 5) return null;

  const view = new DataView(data);
  const prefixLen = view.getUint32(0, true);
  if (prefixLen !== full.length - 4) return null;

  return decodeInner(full.slice(4));
}

export function sendMatchmakingRequest(ws: WebSocket, playerName: string): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  const json = JSON.stringify({ playerName, shapeType: 2 /* capsule */ });
  ws.send(encodeWire(CLIENT_TYPE_MATCHMAKING_REQUEST, json));
}

export function sendPlayerInput(
  ws: WebSocket,
  playerId: number,
  moveX: number,
  moveY: number,
  jump: boolean,
): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  const json = JSON.stringify({ playerId, tick: 0, moveX, moveY, jump, useSkill: false });
  ws.send(encodeWire(CLIENT_TYPE_PLAYER_INPUT, json));
}

export function sendStateHash(ws: WebSocket, tick: number, hash: number): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  const json = JSON.stringify({ tick, hash });
  ws.send(encodeWire(CLIENT_TYPE_STATE_HASH, json));
}
