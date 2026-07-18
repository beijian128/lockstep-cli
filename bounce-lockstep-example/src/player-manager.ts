import CharacterController, { type CharacterControllerOptions } from '@perplexdotgg/bounce-character-controller';
import { Body, NoneFlag, World } from '@perplexdotgg/bounce';
import {
  CapsuleGeometry,
  Mesh,
  MeshLambertMaterial,
  Scene,
} from 'three';

interface PlayerEntry {
  body: Body;
  mesh: Mesh;
  controller: CharacterController;
}

const controllerOptions: Partial<CharacterControllerOptions> = {
  inertiaDecayRate: 100,
  gravityScale: 1,
  walkingSpeed: 9,
  jumpingSpeed: 9,
  canControlMovementDuringJump: true,
  shouldCharacterStickToFloor: true,
};

const CHARACTER_RADIUS = 0.4;
const CHARACTER_HEIGHT = 0.9;

// Reuse one shared capsule shape across all players
let sharedCapsuleShape: ReturnType<World['createCapsule']> | null = null;

function playerColor(playerId: number): number {
  const hue = (playerId * 137.508) % 360;
  return hue;
}

function hslToHex(h: number): number {
  // Quick hue -> RGB for coloring. Accepts h in [0,360], returns hex int.
  const s = 0.7, l = 0.5;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  r = Math.round((r + m) * 255);
  g = Math.round((g + m) * 255);
  b = Math.round((b + m) * 255);
  return (r << 16) | (g << 8) | b;
}

export class PlayerManager {
  private _players = new Map<number, PlayerEntry>();

  addPlayer(world: World, scene: Scene, playerId: number): CharacterController {
    if (!sharedCapsuleShape) {
      sharedCapsuleShape = world.createCapsule({ radius: CHARACTER_RADIUS, height: CHARACTER_HEIGHT });
    }

    const body = world.createKinematicBody({
      shape: sharedCapsuleShape,
      position: { x: playerId * 2 - 2, y: 3, z: 0 },
      belongsToGroups: NoneFlag,
      collidesWithGroups: NoneFlag,
    });

    const controller = new CharacterController(world, controllerOptions);
    controller.setBody(body);

    const color = hslToHex(playerColor(playerId));
    const mesh = new Mesh(
      new CapsuleGeometry(CHARACTER_RADIUS, CHARACTER_HEIGHT, 8, 32),
      new MeshLambertMaterial({ color }),
    );
    mesh.castShadow = true;
    scene.add(mesh);

    this._players.set(playerId, { body, mesh, controller });
    return controller;
  }

  removePlayer(playerId: number): void {
    const entry = this._players.get(playerId);
    if (!entry) return;
    entry.mesh.removeFromParent();
    // Note: body is not destroyed from world here since the world is recreated
    // in this demo. For a long-lived game, call world.destroyBody(entry.body).
    this._players.delete(playerId);
  }

  getController(playerId: number): CharacterController | undefined {
    return this._players.get(playerId)?.controller;
  }

  getBody(playerId: number): Body | undefined {
    return this._players.get(playerId)?.body;
  }

  syncMeshes(): void {
    for (const [, entry] of this._players) {
      entry.mesh.position.set(
        entry.body.position.x,
        entry.body.position.y,
        entry.body.position.z,
      );
      entry.mesh.quaternion.set(
        entry.body.orientation.x,
        entry.body.orientation.y,
        entry.body.orientation.z,
        entry.body.orientation.w,
      );
    }
  }

  allPlayerIds(): number[] {
    return Array.from(this._players.keys());
  }
}
