import {
  ActiveEdgeMode,
  BackFaceMode,
  Body,
  BodyType,
  Capsule,
  CastSettings,
  clamp,
  CollectFacesMode,
  CollisionSettings,
  ConvexRadiusObject,
  degreesToRadians,
  destroyAllInstancesInPool,
  Face,
  GjkCastShapeResult,
  GjkModule,
  Isometry,
  NumberValue,
  PolygonConvexSupport,
  Quat,
  squared,
  SupportMode,
  Vec3,
  World,
} from '@perplexdotgg/bounce';
import { type PoolClass } from 'monomorph';
import { CharacterContact } from './CharacterContact';
import { CharacterConstraint } from './CharacterConstraint';
import { CharacterPlane } from './CharacterPlane';
import { CharacterContactCollector } from './CharacterContactCollector';
import { CharacterCastCollector } from './CharacterCastCollector';

type Vec3Like = {
  x: number;
  y: number;
  z: number;
}

const playerPadding = +0.02;
const speculativeContactDistance = 0.1;
const noMaxSlopeAngle = 0.9999;
const cosMaxSlopeAngle = Math.cos(degreesToRadians(50)); // cos(50 deg to radians)

/**
 * returns a value that is between a and b, based on an exponential decay specified by a decay rate and a time interval
 */
function exponentialDecay(a: number, b: number, decayRate: number, timeInterval: number): number {
  return b + (a - b) * Math.exp(-decayRate * timeInterval);
}

enum GroundState {
  OnGround, ///< Character is on the ground and can move freely.
  OnSteepGround, ///< Character is on a slope that is too steep and can't climb up any further. The caller should start applying downward velocity if sliding from the slope is desired.
  NotSupported, ///< Character is touching an object, but is not supported by it and should fall. The GetGroundXXX functions will return information about the touched object.
  InAir, ///< Character is in the air and is not touching anything.
}

export interface CharacterControllerOptions {
  canControlMovementDuringJump: boolean;
  shouldCharacterStickToFloor: boolean;
  stickToFloorStepDownSpeed: number;
  stickToFloorStepDownDistance: number;
  walkStairsStepUpDistance: number;
  shouldCharacterWalkStairs: boolean;
  walkStairsStepUpAmount: number;
  walkStairsMinStepForward: number;
  walkStairsStepForwardTest: number;
  walkStairsCosAngleForwardContact: number;
  walkingSpeed: number;
  jumpingSpeed: number;
  gravity: Vec3Like;
  gravityScale: number;
  inertiaDecayRate: number;
  // render: {
  //   position: boolean;
  //   movement: boolean;
  //   contactPoint: boolean;
  //   contactNormal: boolean;
  // };
  // gui?: {
  //   inertiaDecayRate?: boolean;
  //   walkingSpeed?: boolean;
  //   jumpingSpeed?: boolean;
  //   gravity?: boolean;
  // };
  // renderGui?: {
  //   position?: boolean;
  //   movement?: boolean;
  // };
}

const defaultCharacterControllerSettings: CharacterControllerOptions = {
  // shapeOptions: { radius: 1, height: 2, translation: { x: 0, y: 2, z: 0 } },
  canControlMovementDuringJump: true,
  shouldCharacterStickToFloor: true,
  stickToFloorStepDownSpeed: 30,
  stickToFloorStepDownDistance: 0.5,
  walkStairsStepUpDistance: 0.4,
  shouldCharacterWalkStairs: false,
  walkStairsStepUpAmount: 0.4,
  walkStairsMinStepForward: 0.02,
  walkStairsStepForwardTest: 0.15,
  walkStairsCosAngleForwardContact: Math.cos(degreesToRadians(75)),
  walkingSpeed: 30,
  jumpingSpeed: 15,
  gravity: { x: 0, y: -25, z: 0 },
  gravityScale: 1,
  inertiaDecayRate: 10, // [1, 25]
  // render: {
  //   position: true,
  //   movement: true,
  //   contactPoint: true,
  //   contactNormal: true,
  // },
};

const verticalVelocity = Vec3.create();
const targetVelocity = Vec3.create();
const result = GjkCastShapeResult.create();
const transform = Isometry.create();
const shapeCenterOfMass = Vec3.create();
const preTranslation = Vec3.create();
const postTranslation = Vec3.create();
const contact_velocity = Vec3.create();
const start = Isometry.create();
const contact = CharacterContact.create();
const startTranslation = Vec3.create();
const startRotation = Isometry.create();
const negatedContactNormal = Vec3.create();
const convex = ConvexRadiusObject.create();
const velocity = Vec3.create();
const last_velocity = Vec3.create();
const plane_normal = Vec3.create();
const vertical_plane_normal = Vec3.create();
const normalized_vertical_plane_normal = Vec3.create();
const relative_velocity = Vec3.create();
const new_velocity = Vec3.create();
const other_normal = Vec3.create();
const tempVelocity = Vec3.create();
const slide_dir = Vec3.create();
const velocity_in_slide_dir = Vec3.create();
const perpendicular_velocity = Vec3.create();
const other_perpendicular_velocity = Vec3.create();
const negatedNormal = Vec3.create();
const relativeVelocity = Vec3.create();
const centerOfMass = Vec3.create();
const momentArm = Vec3.create();
const jacobian = Vec3.create();
const impulse = Vec3.create();
const positionDisplacement = Vec3.create();
const desiredHorizontalStep = Vec3.create();
const desiredStepVector = Vec3.create();
const achieved_horizontal_step = Vec3.create();
const achievedStepVector = Vec3.create();
const step_forward_normalized = Vec3.create();
const step_forward = Vec3.create();
const step_forward_test = Vec3.create();
const new_position = Vec3.create();
const stepDownVector = Vec3.create();
const movementDirection = Vec3.create();
const desired_velocity = Vec3.create();
const normal = Vec3.create();
const inv_transform = Isometry.create();
const avg_normal = Vec3.create();
const avg_velocity = Vec3.create();
const contact_position = Vec3.create();
const deepest_contact_velocity = Vec3.create();
const displacement = Vec3.create();
const time_simulated = NumberValue.create();
const down = Vec3.create();
const horizontal_velocity = Vec3.create();
const up = Vec3.create();
const up_position = Vec3.create();
const character_velocity = Vec3.create();
const horizontal_movement = Vec3.create();
const test_position = Vec3.create();
const test_velocity = Vec3.create();
const cast_contact = CharacterContact.create();
const stickToFloorCastContact = CharacterContact.create();
const walkStairsCastContact = CharacterContact.create();
const walkStairsTestCastContact = CharacterContact.create();

const gjkModule = new GjkModule();

export class CharacterController {
  options: CharacterControllerOptions;

  // internal
  hasGroundBody: boolean = false;
  groundBody: Body | null = null;
  groundState: GroundState = GroundState.InAir;
  maxHitsExceeded = false;
  lastDeltaTime = 0;
  allowSliding: boolean = false;
  inputX: number = 0;
  inputZ: number = 0;
  inputJump: boolean = false;

  world: World;
  declare body: Body;
  declare shape: Capsule;
  face: Face;
  supportingVolume: CharacterPlane;

  position: Vec3;
  groundNormal: Vec3;
  linearVelocity: Vec3;
  verticalVelocity: Vec3;
  newVelocity: Vec3;
  rotatedGravity: Vec3;
  rotatedDesiredVelocity: Vec3;
  horizontalVelocity: Vec3;
  up: Vec3;
  groundVelocity: Vec3;
  desiredVelocity: Vec3;
  desiredVelocity2: Vec3;
  gravity: Vec3;
  zero: Vec3;
  displacement: Vec3;
  oldPosition: Vec3;
  walkStairsStepUp: Vec3;
  walkStairsStepDownExtra: Vec3;
  groundPosition: Vec3;
  steepSlopeNormals: PoolClass<Vec3>;
  stickToFloorStepDown: Vec3;
  normalizedMovement: Vec3;

  rotation: Quat;
  upRotation: Quat;

  contacts: PoolClass<CharacterContact>;
  castContacts: PoolClass<CharacterContact>;
  constraints: PoolClass<CharacterConstraint>;
  activeContacts: PoolClass<CharacterContact>;
  ignoredContacts: Set<CharacterContact>;

  contactCollector: CharacterContactCollector;
  castCollector: CharacterCastCollector;

  constructor(
    world: World,
    options?: Partial<CharacterControllerOptions>
  ) {
    this.options = { ...defaultCharacterControllerSettings, ...options };
    this.world = world;

    const vec3s = new Vec3.Pool();
    this.position = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.groundNormal = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.linearVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.verticalVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.newVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.rotatedGravity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.rotatedDesiredVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.horizontalVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.desiredVelocity2 = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.up = Vec3.create({ x: 0, y: 1, z: 0 }, vec3s);
    this.groundVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.desiredVelocity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.gravity = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.zero = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.displacement = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.oldPosition = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.walkStairsStepUp = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.walkStairsStepDownExtra = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.groundPosition = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.steepSlopeNormals = new Vec3.Pool();
    this.stickToFloorStepDown = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    this.normalizedMovement = Vec3.create({ x: 0, y: 0, z: 0 }, vec3s);
    const quats = new Quat.Pool();

    this.rotation = Quat.create({ x: 0, y: 0, z: 0, w: 1 }, quats);
    this.upRotation = Quat.create({ x: 0, y: 0, z: 0, w: 1 }, quats);

    this.contacts = new CharacterContact.Pool();
    this.castContacts = new CharacterContact.Pool();
    this.constraints = new CharacterConstraint.Pool();
    this.activeContacts = new CharacterContact.Pool();
    this.ignoredContacts = new Set<CharacterContact>();

    // create a face allocation for collision detection w/ 32 max vertices (arbitrary)
    this.face = Face.create({
      numVertices: 0,
      buffer: { pool: new Vec3.Pool(32), maxLength: 32 },
    }) as Face;

    this.supportingVolume = CharacterPlane.create();
    this.supportingVolume.normal.set({ x: 0, y: 1, z: 0 });
    this.supportingVolume.distance = -1e10;

    this.setTargetPosition(0, 0, 0);
    this.setTargetMovement(0, 0, false);

    this.contactCollector = new CharacterContactCollector();
    this.castCollector = new CharacterCastCollector();
  }

  setBody(body: Body) {
    this.body = body;
    this.shape = body.shape as Capsule;
    this.setTargetPosition(this.body.position.x, this.body.position.y, this.body.position.z);
    this.setTargetMovement(0, 0, false);
  }

  isSupported(): boolean {
    return this.groundState === GroundState.OnGround || this.groundState === GroundState.OnSteepGround;
  }

  isOnGround(): boolean {
    return this.groundState === GroundState.OnGround;
  }

  isGroundSlopeTooSteep(): boolean {
    return this.isSlopeTooSteep(this.groundNormal);
  }

  getVerticalVelocity(out: Vec3): void {
    out.copy(this.up).scale(this.linearVelocity.dot(this.up));
  }

  getHorizontalVelocity(out: Vec3): void {
    this.getVerticalVelocity(verticalVelocity);
    out.subtractVectors(this.linearVelocity, verticalVelocity);
  }

  isMovingTowardsGround(): boolean {
    this.getVerticalVelocity(verticalVelocity);
    return verticalVelocity.y - this.groundVelocity.y < 0.1;
  }

  isCharacterInertiaEnabled(): boolean {
    return true;
  }
  /**
   * updates the character's target movement vector. a negative targetSpeed will cause the character controller to skip the update
   */
  setTargetMovement(x: number, z: number, jump: boolean) {
    this.inputX = x;
    this.inputZ = z;
    this.normalizedMovement.set({ x: x, y: 0, z: z });
    this.inputJump = jump;
  }

  /**
   * updates the character's target position
   */
  setTargetPosition(x: number, y: number, z: number) {
    this.oldPosition.set({ x: x, y: y, z: z });
    this.position.set({ x: x, y: y, z: z });
  }

  get upVector(): Vec3 {
    if (this.groundNormal.isCloseToZero(1e-6)) {
      return this.up;
    } else {
      return this.groundNormal;
    }
  }

  update(dt: number) {
    const movementDirection = this.normalizedMovement;
    const playerControlsHorizontalVelocity = this.options.canControlMovementDuringJump || this.isSupported();
    if (playerControlsHorizontalVelocity) {
      const isStopping = movementDirection.length() < 1.0e-12;

      targetVelocity.zero();
      if (!isStopping) {
        targetVelocity.addScaled(movementDirection, this.options.walkingSpeed);
      }

      this.desiredVelocity2.x = exponentialDecay(
        this.desiredVelocity2.x,
        targetVelocity.x,
        this.options.inertiaDecayRate,
        dt
      );
      this.desiredVelocity2.y = exponentialDecay(
        this.desiredVelocity2.y,
        targetVelocity.y,
        this.options.inertiaDecayRate,
        dt
      );
      this.desiredVelocity2.z = exponentialDecay(
        this.desiredVelocity2.z,
        targetVelocity.z,
        this.options.inertiaDecayRate,
        dt
      );

      this.allowSliding = !(movementDirection.length() < 1.0e-12 && this.desiredVelocity2.length() < 1.0e-12);
    } else {
      // While in air we allow sliding
      this.allowSliding = true;
    }

    this.upRotation.fromArray([0, 0, 0, 1]); // TODO: we should handle dynamic up vectors
    this.up.fromArray([0, 1, 0]);
    this.up.transformVectorByQuat(this.up, this.upRotation);

    // update ground velocity
    if (this.groundBody !== null) {
      switch (this.groundBody.type) {
        case BodyType.kinematic: {
          // TODO: can this behavior be improved?
          this.groundVelocity.copy(this.groundBody.linearVelocity);
          break;
        }

        case BodyType.dynamic:
        case BodyType.static: {
          this.groundVelocity.zero();
          break;
        }

        default: {
          throw new Error('unsupported body type');
        }
      }
    } else {
      this.groundVelocity.zero();
    }

    this.verticalVelocity.copy(this.up).scale(this.linearVelocity.dot(this.up));
    this.gravity.set(this.options.gravity);
    this.gravity.scale(this.options.gravityScale);

    this.newVelocity.zero();
    const isMovingTowardsGround = this.verticalVelocity.y - this.groundVelocity.y < 0.1; // TODO: we can make the threshold a setting
    if (this.isOnGround() && isMovingTowardsGround) {
      this.newVelocity.copy(this.groundVelocity);

      if (this.inputJump && isMovingTowardsGround) {
        this.newVelocity.addScaled(this.up, this.options.jumpingSpeed);
      }
    } else {
      this.newVelocity.copy(this.verticalVelocity);
    }

    // gravity
    this.rotatedGravity.copy(this.gravity).scale(dt);
    this.rotatedGravity.transformVectorByQuat(this.rotatedGravity, this.upRotation);
    this.newVelocity.addVector(this.rotatedGravity);

    if (playerControlsHorizontalVelocity) {
      // player input
      this.rotatedDesiredVelocity.transformVectorByQuat(this.desiredVelocity2, this.upRotation);
      this.newVelocity.addVector(this.rotatedDesiredVelocity);
    } else {
      // preserve horizontal velocity
      this.horizontalVelocity.subtractVectors(this.linearVelocity, this.verticalVelocity);
      this.newVelocity.addVector(this.horizontalVelocity);
    }

    this.linearVelocity.copy(this.newVelocity);

    if (!this.options.shouldCharacterStickToFloor) {
      this.stickToFloorStepDown.fromArray([0, 0, 0]);
    } else {
      this.stickToFloorStepDown.copy(this.up).scale(-this.options.stickToFloorStepDownDistance);
    }

    if (!this.options.shouldCharacterWalkStairs) {
      this.walkStairsStepUp.fromArray([0, 0, 0]);
    } else {
      this.walkStairsStepUp.copy(this.up).scale(+this.options.walkStairsStepUpDistance);
    }

    // finally, we can ask the character controller to move the character
    this.extendedUpdateCharacter(dt);
    this.body.position.copy(this.position);
    this.body.linearVelocity.subtractVectors(this.position, this.oldPosition);
    this.body.linearVelocity.scale(1 / dt);
    if (this.body.linearVelocity.length() > this.options.walkingSpeed) {
      this.body.linearVelocity.normalize();
      this.body.linearVelocity.scale(this.options.walkingSpeed);
    }

    this.body.commitChanges();

  }

  getContactsAtPosition(
    inPosition: Vec3,
    inMovementDirection: Vec3,
    inShape: Capsule,
    outContacts: PoolClass<CharacterContact>
  ) {
    // Remove previous results
    destroyAllInstancesInPool(outContacts);

    // Collide shape
    this.contactCollector.initialize(
      this,
      256, // this.settings.maxNumHits,
      0.999, // this.settings.hitReductionCosMaxAngle,
      this.up, // this.settings.up,
      this.position,
      outContacts
    );

    this.checkCollision(
      inPosition,
      this.rotation,
      inMovementDirection,
      speculativeContactDistance,
      // this.settings.predictiveContactDistance,
      inShape,
      this.position,
      this.contactCollector
    );

    // Flag if we exceeded the max number of hits
    this.maxHitsExceeded = this.contactCollector.maxHitsExceeded;

    // Reduce distance to contact by padding to ensure we stay away from the object by a little margin
    // (this will make collision detection cheaper - especially for sweep tests as they won't hit the surface if we're properly sliding)
    for (const contact of outContacts) {
      contact.distance -= playerPadding;
      // outContacts.distance -= this.settings.padding;
    }
  }

  correctFractionForCharacterPadding(
    inShape: Capsule,
    inStart: Isometry,
    inDisplacement: Vec3,
    convexB: ConvexRadiusObject,
    outContact: CharacterContact
  ): boolean {
    // Get the support function for the shape we're casting
    const convexA = inShape.computeSupportShape(SupportMode.IncludeConvexRadius, 1);

    result.lambda = outContact.fraction;
    gjkModule.castShape(result, inStart, inDisplacement, 1e-4, convexA, convexB, 0, 0);
    outContact.fraction = result.lambda;
    return result.isHitFound;

    // TODO: handle rotated/translated shape
  }

  checkCollision(
    inPosition: Vec3,
    inRotation: Quat,
    inMovementDirection: Vec3,
    inMaxSeparationDistance: number,
    inShape: Capsule,
    inBaseTranslation: Vec3,
    ioCollector: CharacterContactCollector
  ) {
    // Query shape transform

    transform.matrix.identity();
    this.getCenterOfMassTransform(transform, inPosition, inRotation, inShape);

    // Settings for collide shape
    const settings: CollisionSettings = {
      maxSeparation: playerPadding + inMaxSeparationDistance,
      collisionTolerance: 1e-4,
      activeEdgeMode: ActiveEdgeMode.CollideOnlyWithActive,
      collectFacesMode: CollectFacesMode.NoFaces,
      penetrationTolerance: 1e-4,
      backFaceMode: BackFaceMode.CollideWithBackFaces,
      activeEdgeMovementDirectionX: inMovementDirection.x,
      activeEdgeMovementDirectionY: inMovementDirection.y,
      activeEdgeMovementDirectionZ: inMovementDirection.z,
    };

    // Collide shape
    this.world.collideBodiesModule.collideShape(inShape, 1.0, transform, ioCollector, settings, inBaseTranslation);
  }

  // This function returns the actual center of mass of the shape, not corrected for the character padding
  getCenterOfMassTransform(outIsometry: Isometry, position: Vec3, rotation: Quat, shape: Capsule) {
    // get pretranslation vector

    shapeCenterOfMass.copy(shape.computedCenterOfMass);
    preTranslation.addVectors(this.zero /*this.settings.shapeOffset*/, shapeCenterOfMass);

    // get posttranslation vector

    postTranslation.scaleVector(this.up, playerPadding /*this.settings.padding*/);

    // get transform
    outIsometry.matrix.fromRotationTranslation(rotation, position);
    outIsometry.matrix.preTranslated(preTranslation);
    outIsometry.matrix.postTranslated(postTranslation);
  }

  removeConflictingContacts(ioContacts: PoolClass<CharacterContact>, outIgnoredContacts: Set<CharacterContact>) {
    // Only use this algorithm if we're penetrating further than this (due to numerical precision issues we can always penetrate a little bit and we don't want to discard contacts if they just have a tiny penetration)
    // We do need to account for padding (see GetContactsAtPosition) that is removed from the contact distances, to compensate we add it to the cMinRequiredPenetration
    const minRequiredPenetration = 1.25 * playerPadding; //this.settings.padding;

    let size = ioContacts.length;

    const contactsToDiscard = new Set<CharacterContact>();

    // Discard conflicting penetrating contacts
    for (let c1 = 0; c1 < size; c1++) {
      const contact1 = ioContacts.array[c1];
      // const id1 = world.structsBufferFloat64[ioContacts.startOffset + c1 * ioContacts.structLength + 0];
      if (contactsToDiscard.has(contact1)) {
        continue;
      }

      if (contact1.distance <= -minRequiredPenetration) {
        // Only for penetrations
        for (let c2 = c1 + 1; c2 < size; c2++) {
          const contact2 = ioContacts.array[c2];
          // const id2 = world.structsBufferFloat64[ioContacts.startOffset + c2 * ioContacts.structLength + 0];
          if (contactsToDiscard.has(contact2)) {
            continue;
          }

          if (
            contact1.bodyB === contact2.bodyB && // Only same body
            contact2.distance <= -minRequiredPenetration && // Only for penetrations
            contact1.contactNormal.dot(contact2.contactNormal) < 0 // Only opposing normals
          ) {
            // Discard contacts with the least amount of penetration
            if (contact1.distance < contact2.distance) {
              // Discard the 2nd contact
              outIgnoredContacts.add(contact2);
              contactsToDiscard.add(contact2);
            } else {
              // Discard the first contact
              outIgnoredContacts.add(contact1);
              contactsToDiscard.add(contact1);
              break;
            }
          }
        }
      }
    }

    // Remove contacts
    for (const contact of contactsToDiscard) {
      contact.destroy();
    }
  }

  determineConstraints(
    inContacts: PoolClass<CharacterContact>,
    inDeltaTime: number,
    outConstraints: PoolClass<CharacterConstraint>
  ) {
    destroyAllInstancesInPool(outConstraints);

    for (const contact of inContacts) {
      contact_velocity.copy(contact.linearVelocity);

      // Penetrating contact: Add a contact velocity that pushes the character out at the desired speed
      if (contact.distance < 0) {
        contact_velocity.addScaledToVector(
          contact_velocity,
          contact.contactNormal,
          (-contact.distance * 1) /*this.settings.penetrationRecoverySpeed*/ / inDeltaTime
        );
      }

      // Convert to a constraint
      const constraint = CharacterConstraint.create(undefined, outConstraints);
      constraint.setDefaults();
      constraint.contact.copy(contact);
      constraint.linearVelocity.copy(contact_velocity);
      constraint.plane.normal.copy(contact.contactNormal);
      constraint.plane.distance = contact.distance;
      constraint.isSteepSlope = false;

      // Next check if the angle is too steep and if it is add an additional constraint that holds the character back
      if (this.isSlopeTooSteep(contact.surfaceNormal)) {
        // Only take planes that point up.
        // Note that we use the contact normal to allow for better sliding as the surface normal may be in the opposite direction of movement.
        const dot = contact.contactNormal.dot(this.up);

        // Add a little slack, if the normal is perfectly horizontal we already have our vertical plane.
        if (dot > 1e-3) {
          // Mark the slope constraint as steep
          constraint.isSteepSlope = true;

          // Make horizontal normal

          normal.addScaledToVector(contact.contactNormal, this.up, -dot);
          normal.normalizeVector(normal);

          // Create a secondary constraint that blocks horizontal movement
          const constraint2 = CharacterConstraint.create(undefined, outConstraints);
          constraint2.contact.copy(contact);
          constraint2.contact.linearVelocity.scaleVector(normal, contact_velocity.dot(normal)); // Project the contact velocity on the new normal so that both planes push at an equal rate
          constraint2.plane.normal.copy(normal);
          constraint2.plane.distance = contact.distance / normal.dot(contact.contactNormal); // Calculate the distance we have to travel horizontally to hit the contact plane
        }
      }

    }
  }

  isSlopeTooSteep(inNormal: Vec3): boolean {
    return cosMaxSlopeAngle < noMaxSlopeAngle && inNormal.dot(this.up) < cosMaxSlopeAngle;
  }

  moveShape(
    inShape: Capsule,
    ioPosition: Vec3,
    inVelocity: Vec3,
    inDeltaTime: number,
    outActiveContacts: PoolClass<CharacterContact> | null
  ) {
    inVelocity.normalizedOr(movementDirection, this.zero);

    let time_remaining = inDeltaTime;
    for (
      let iteration = 0;
      iteration < 5 /* this.settings.maxCollisionIterations */ &&
      time_remaining >= 1.0e-4 /*this.settings.minTimeRemaining*/;
      iteration++
    ) {
      // Determine contacts in the neighborhood
      this.getContactsAtPosition(ioPosition, movementDirection, inShape, this.contacts);

      // Remove contacts with the same body that have conflicting normals
      this.removeConflictingContacts(this.contacts, this.ignoredContacts);

      // Convert contacts into constraints
      this.determineConstraints(this.contacts, inDeltaTime, this.constraints);

      // Solve the displacement using these constraints

      displacement.zero();

      time_simulated.value = 0;

      this.solveConstraints(
        inVelocity,
        inDeltaTime,
        time_remaining,
        this.constraints,
        this.ignoredContacts,
        time_simulated,
        displacement
      );

      // Store the contacts now that the colliding ones have been marked
      if (outActiveContacts !== null) {
        this.copyActiveContact(this.contacts, outActiveContacts);
      }

      // Do a sweep to test if the path is really unobstructed
      cast_contact.setDefaults();
      if (this.getFirstContactForSweep(ioPosition, displacement, cast_contact, this.ignoredContacts)) {
        displacement.scaleVector(displacement, cast_contact.fraction);
        time_simulated.value *= cast_contact.fraction;
      }

      this.displacement.copy(displacement);

      // Update the position
      ioPosition.addVectors(ioPosition, displacement);
      time_remaining -= time_simulated.value;

      // If the displacement during this iteration was too small we assume we cannot further progress this update
      if (displacement.squaredLength() < 1e-8) {
        break;
      }
    }
  }

  copyActiveContact(contacts: PoolClass<CharacterContact>, activeContacts: PoolClass<CharacterContact>) {
    // clear activeContact
    destroyAllInstancesInPool(activeContacts);

    // copy all contacts to activeContact
    for (const contact of contacts) {
      const activeContact = CharacterContact.create(undefined, activeContacts);
      activeContact.setDefaults();
      activeContact.copy(contact);
    }
  }

  getFirstContactForSweep(
    inPosition: Vec3,
    inDisplacement: Vec3,
    outContact: CharacterContact,
    inIgnoredContacts: Set<CharacterContact>
  ): boolean {
    // Too small distance -> skip checking
    const displacement_len_sq = inDisplacement.squaredLength();
    if (displacement_len_sq < 1e-8) {
      return false;
    }

    // Calculate start transform

    start.matrix.identity();
    this.getCenterOfMassTransform(start, inPosition, this.rotation, this.shape);

    // Settings for the cast

    const settings: CastSettings = {
      maxSeparation: 0.02,
      collisionTolerance: 1e-4,
      activeEdgeMode: ActiveEdgeMode.CollideOnlyWithActive,
      collectFacesMode: CollectFacesMode.NoFaces,
      penetrationTolerance: 1e-4,
      backFaceMode: BackFaceMode.CollideWithBackFaces,
      activeEdgeMovementDirectionX: 0,
      activeEdgeMovementDirectionY: 0,
      activeEdgeMovementDirectionZ: 0,
      backFaceModeTriangles: BackFaceMode.CollideWithBackFaces,
      backFaceModeConvex: BackFaceMode.IgnoreBackFaces,
      useShrunkenShapeAndConvexRadius: true,
      returnDeepestPoint: false,
    };

    // Calculate how much extra fraction we need to add to the cast to account for the character padding
    const character_padding_fraction = playerPadding / Math.sqrt(displacement_len_sq);

    // Cast shape

    contact.setDefaults();
    contact.fraction = 1.0 + character_padding_fraction;

    start.matrix.getTranslation(startTranslation);

    start.matrix.getRotationMatrix4(startRotation.matrix);

    this.castCollector.initialize(this, inDisplacement, this.up, inIgnoredContacts, startTranslation, contact);
    this.castCollector.resetEarlyOutFraction();

    this.world.collideBodiesModule.castShape(
      this.shape,
      1.0,
      start,
      inDisplacement,
      settings,
      startTranslation,
      this.castCollector
    );

    if (contact.bodyB === null) {
      return false;
    }

    // Store contact
    outContact.copy(contact);

    // Fetch the face we're colliding with
    const bodyB = outContact.bodyB!;

    const face = this.face;
    face.clear();

    negatedContactNormal.negateVector(outContact.contactNormal);

    bodyB.computeSupportingFace(face, outContact.subShapeIdB, negatedContactNormal, startTranslation);

    let corrected = false;
    if (face.numVertices >= 2) {
      // Inflate the colliding face by the character padding
      // TODO: clean up this garbage generation
      const polygon = new PolygonConvexSupport();
      polygon.vertices = face;

      // TODO: clean up this garbage generation
      convex.setData(playerPadding, polygon);

      // Correct fraction to hit this inflated face instead of the inner shape
      corrected = this.correctFractionForCharacterPadding(
        this.shape,
        startRotation,
        inDisplacement,
        convex,
        outContact
      );
    }
    if (!corrected) {
      // When there's only a single contact point or when we were unable to correct the fraction,
      // we can just move the fraction back so that the character and its padding don't hit the contact point anymore
      outContact.fraction = Math.max(0, outContact.fraction - character_padding_fraction);
    }

    // Ensure that we never return a fraction that's bigger than 1 (which could happen due to float precision issues).
    outContact.fraction = clamp(outContact.fraction, 0, 1);

    return true;
  }

  solveConstraints(
    inVelocity: Vec3,
    inDeltaTime: number,
    inTimeRemaining: number,
    ioConstraints: PoolClass<CharacterConstraint>,
    ioIgnoredContacts: Set<CharacterContact>,
    outTimeSimulated: NumberValue,
    outDisplacement: Vec3
  ) {
    // If there are no constraints we can immediately move to our target
    const n_constraints = ioConstraints.length;
    if (n_constraints === 0) {
      outDisplacement.scaleVector(inVelocity, inTimeRemaining);
      outTimeSimulated.value = inTimeRemaining;
      return;
    }

    // // TODO: Create array that holds the constraints in order of time of impact (sort will happen later)
    // const sorted_constraint_ids = new Array<number>();
    // for (const id of ioConstraints.ids) {
    //   sorted_constraint_ids.push(id);
    // }

    // This is the velocity we use for the displacement, if we hit something it will be shortened

    velocity.copy(inVelocity);

    // Keep track of the last velocity that was applied to the character so that we can detect when the velocity reverses

    last_velocity.copy(inVelocity);

    // Start with no displacement
    outDisplacement.zero();
    outTimeSimulated.value = 0;

    // These are the contacts that we hit previously without moving a significant distance
    const previousConstraints = new Array<CharacterConstraint | null>(n_constraints).fill(null);
    let num_previous_contacts = 0;

    // Loop for a max amount of iterations
    for (let iterations = 0; iterations < 15 /*this.settings.maxConstraintIterations*/; iterations++) {
      // Calculate time of impact for all constraints
      for (const constraint of ioConstraints) {
        // Project velocity on plane direction

        relativeVelocity.subtractVectors(constraint.linearVelocity, velocity);
        constraint.projectedVelocity = constraint.plane.normal.dot(relativeVelocity);

        if (constraint.projectedVelocity < 1e-6) {
          constraint.toi = Infinity;
        } else {
          // Distance to plane
          // TODO: this is negated, which is a divergence from the reference
          const dist = constraint.plane.getSignedDistance(outDisplacement);

          if (dist - constraint.projectedVelocity * inTimeRemaining > -1e-4) {
            // Too little penetration, accept the movement
            constraint.toi = Infinity;
          } else {
            // Calculate time of impact
            constraint.toi = Math.max(0, dist / constraint.projectedVelocity);
          }
        }
      }

      // TODO: sort constraints on proximity using toi
      const tois: Array<{ constraint: CharacterConstraint; toi: number }> = [];
      for (const constraint of ioConstraints) {
        tois.push({ constraint: constraint, toi: constraint.toi });
      }

      tois.sort((a, b) => a.toi - b.toi);

      const sortedConstraints = tois.map(x => x.constraint);

      // Find the first valid constraint
      let first_valid_constraint: CharacterConstraint | null = null;

      for (const constraint of sortedConstraints) {
        // Take the first contact and see if we can reach it
        if (constraint.toi >= inTimeRemaining) {
          // We can reach our goal!
          outDisplacement.addScaledToVector(outDisplacement, velocity, inTimeRemaining);
          outTimeSimulated.value += inTimeRemaining;
          return;
        }

        // Test if this contact was discarded by the contact callback before
        if (constraint.contact.wasDiscarded) {
          continue;
        }

        // Check if we made contact with this before
        if (!constraint.contact.hadCollision) {
          // Handle the contact
          if (!this.handleContact(velocity, constraint, inDeltaTime)) {
            // Constraint should be ignored, remove it from the list
            constraint.contact.wasDiscarded = true;

            // Mark it as ignored for GetFirstContactForSweep // TODO: GetFirstContactForSweep is not using ignoredContacts yet
            ioIgnoredContacts.add(constraint.contact);
            continue;
          }

          constraint.contact.hadCollision = true;
        }

        // Cancel velocity of constraint if it cannot push the character
        if (!constraint.contact.canPushCharacter) {
          constraint.linearVelocity.zero();
        }

        // We found the first constraint that we want to collide with
        first_valid_constraint = constraint;
        break;
      }

      if (first_valid_constraint === null) {
        // All constraints were discarded, we can reach our goal!
        outDisplacement.addScaledToVector(outDisplacement, velocity, inTimeRemaining);
        outTimeSimulated.value += inTimeRemaining;
        return;
      }

      // Move to the contact
      outDisplacement.addScaledToVector(outDisplacement, velocity, first_valid_constraint.toi);
      inTimeRemaining -= first_valid_constraint.toi;
      outTimeSimulated.value += first_valid_constraint.toi;

      // If there's not enough time left to be simulated, bail
      if (inTimeRemaining < 1.0e-4 /*this.settings.minTimeRemaining*/) {
        return;
      }

      // If we've moved significantly, clear all previous contacts
      if (first_valid_constraint.toi > 1e-4 /*this.settings.maxMoveDistance */) {
        num_previous_contacts = 0;
      }

      // Get the normal of the plane we're hitting

      plane_normal.copy(first_valid_constraint.plane.normal);

      // If we're hitting a steep slope we cancel the velocity towards the slope first so that we don't end up slidinng up the slope
      // (we may hit the slope before the vertical wall constraint we added which will result in a small movement up causing jitter in the character movement)
      if (first_valid_constraint.isSteepSlope) {
        // We're hitting a steep slope, create a vertical plane that blocks any further movement up the slope (note: not normalized)

        vertical_plane_normal.addScaledToVector(plane_normal, this.up, -plane_normal.dot(this.up));

        // Get the relative velocity between the character and the constraint

        relative_velocity.subtractVectors(velocity, first_valid_constraint.linearVelocity);

        // Remove velocity towards the slope

        normalized_vertical_plane_normal.scaleVector(vertical_plane_normal, 1 / vertical_plane_normal.squaredLength());
        velocity.addScaledToVector(
          velocity,
          normalized_vertical_plane_normal,
          -Math.min(0, relative_velocity.dot(vertical_plane_normal))
        );
      }

      // Get the relative velocity between the character and the constraint

      relative_velocity.subtractVectors(velocity, first_valid_constraint.linearVelocity);

      // Calculate new velocity if we cancel the relative velocity in the normal direction

      new_velocity.addScaledToVector(velocity, plane_normal, -relative_velocity.dot(plane_normal));

      // Find the normal of the previous contact that we will violate the most if we move in this new direction
      let highest_penetration = 0;
      let otherConstraint: CharacterConstraint | null = null;
      for (let i = 0; i < num_previous_contacts; ++i) {
        const previousConstraint = previousConstraints[i];
        if (previousConstraint === null) {
          continue;
        }

        if (previousConstraint !== first_valid_constraint) {
          // Calculate how much we will penetrate if we move in this direction
          other_normal.copy(previousConstraint.plane.normal);

          tempVelocity.subtractVectors(previousConstraint.linearVelocity, new_velocity);
          const penetration = tempVelocity.dot(other_normal);

          if (penetration > highest_penetration) {
            // We don't want parallel or anti-parallel normals as that will cause our cross product below to become zero. Slack is approx 10 degrees.
            const dot = other_normal.dot(plane_normal);
            if (dot < 0.984 && dot > -0.984) {
              highest_penetration = penetration;
              otherConstraint = previousConstraint;
            }
          }
        }
      }

      // Check if we found a 2nd constraint
      if (otherConstraint !== null) {
        // Calculate the sliding direction and project the new velocity onto that sliding direction

        other_normal.copy(otherConstraint.plane.normal);

        slide_dir.crossVectors(plane_normal, other_normal);
        slide_dir.normalizeVector(slide_dir);

        velocity_in_slide_dir.scaleVector(slide_dir, new_velocity.dot(slide_dir));

        // Cancel the constraint velocity in the other constraint plane's direction so that we won't try to apply it again and keep ping ponging between planes
        first_valid_constraint.linearVelocity.addScaledToVector(
          first_valid_constraint.linearVelocity,
          other_normal,
          -Math.min(0, first_valid_constraint.linearVelocity.dot(other_normal))
        );

        // Cancel the other constraints velocity in this constraint plane's direction so that we won't try to apply it again and keep ping ponging between planes
        otherConstraint.linearVelocity.addScaledToVector(
          otherConstraint.linearVelocity,
          plane_normal,
          -Math.min(0, otherConstraint.linearVelocity.dot(plane_normal))
        );

        // Calculate the velocity of this constraint perpendicular to the slide direction

        perpendicular_velocity.addScaledToVector(
          first_valid_constraint.linearVelocity,
          slide_dir,
          -first_valid_constraint.linearVelocity.dot(slide_dir)
        );

        // Calculate the velocity of the other constraint perpendicular to the slide direction

        other_perpendicular_velocity.addScaledToVector(
          otherConstraint.linearVelocity,
          slide_dir,
          -otherConstraint.linearVelocity.dot(slide_dir)
        );

        // Add all components together
        new_velocity.addVectors(velocity_in_slide_dir, perpendicular_velocity);
        new_velocity.addVectors(new_velocity, other_perpendicular_velocity);
      }

      // Don't allow the character to slide down static not-too-steep surfaces when not actively moving and when not on a moving platform
      if (
        !this.allowSliding &&
        first_valid_constraint.contact.linearVelocity.isNearZero() &&
        !this.isSlopeTooSteep(first_valid_constraint.contact.contactNormal)
      ) {
        new_velocity.zero();
      }

      // Update the velocity
      velocity.copy(new_velocity);

      // Add the contact to the list so that next iteration we can avoid violating it again
      previousConstraints[num_previous_contacts] = first_valid_constraint;
      num_previous_contacts++;

      // Check early out
      // 1: Constraint should not be pushing, otherwise there may be other constraints that are pushing us
      // 2: There's not enough velocity left
      if (first_valid_constraint.projectedVelocity < 1e-8 && velocity.squaredLength() < 1e-8) {
        return;
      }

      // If the constraint has velocity we accept the new velocity, otherwise check that we didn't reverse velocity
      if (!first_valid_constraint.linearVelocity.isNearZero(1e-8)) {
        last_velocity.copy(first_valid_constraint.linearVelocity);
      } else if (velocity.dot(last_velocity) < 0) {
        return;
      }
    }
  }

  handleContact(inVelocity: Vec3, ioConstraint: CharacterConstraint, inDeltaTime: number): boolean {
    const contact = ioConstraint.contact;

    // Validate the contact point
    // if (!this.validateContact(contact)) {
    //   return false;
    // }

    // Send contact added event

    // settings.setDefaults();

    negatedNormal.negateVector(contact.contactNormal);

    // if (this.listener) {
    //   this.listener.onContactAdded(this, contact.bodyBId, contact.position, negatedNormal, settings);
    // }

    // contact.canPushCharacter = settings.canPushCharacter;
    contact.canPushCharacter = true;

    if (contact.motionTypeB === BodyType.kinematic) {
      contact.canPushCharacter = true;
    }

    // case: if the body is not dynamic, done
    if (contact.motionTypeB !== BodyType.dynamic) {
      return true;
    }

    let canReceiveImpulses;
    canReceiveImpulses = true;

    // case: if the body cannot receive impulses, done
    if (canReceiveImpulses === false) {
      return true;
    }

    // Calculate the velocity that we want to apply at B so that it will start moving at the character's speed at the contact point
    const damping = 0.9;
    const penetrationResolution = 0.4;

    relativeVelocity.subtractVectors(inVelocity, contact.linearVelocity);

    const projectedVelocity = relativeVelocity.dot(contact.contactNormal);
    const deltaVelocity =
      -projectedVelocity * damping - (Math.min(contact.distance, 0) * penetrationResolution) / inDeltaTime;

    // Don't apply impulses if we're separating
    if (deltaVelocity < 0) {
      return true;
    }

    // Determine mass properties of the body we're colliding with
    const body = contact.bodyB!;

    centerOfMass.copy(body.computedCenterOfMassPosition);

    // Calculate the inverse of the mass of body B as seen at the contact point in the direction of the contact normal

    momentArm.subtractVectors(contact.position, centerOfMass);

    jacobian.crossVectors(momentArm, contact.contactNormal);

    const inverseEffectiveMass = body.computeInverseEffectiveMass(jacobian);

    // Impulse P = M dv
    let impulseMagnitude = deltaVelocity / inverseEffectiveMass;

    // Clamp the impulse according to the character strength, character strength is a force in newtons, P = F dt
    // do not clamp if the character cannot be pushed
    // TODO: make this a setting
    const maxStrength = 1000000;
    if (contact.canPushCharacter) {
      const maxImpulse = maxStrength * inDeltaTime;
      impulseMagnitude = Math.min(impulseMagnitude, maxImpulse);
    }

    // Calculate the world space impulse to apply

    impulse.scaleVector(contact.contactNormal, -impulseMagnitude);

    // Cancel impulse in down direction (we apply gravity later)
    const impulseInUpwardDirection = impulse.dot(this.up);
    if (impulseInUpwardDirection < 0) {
      impulse.addScaledToVector(impulse, this.up, -impulseInUpwardDirection);
    }

    // Now apply the impulse
    body.applyImpulse(impulse, contact.position, false);
    this.world.sleepModule.wakeBodyUp(body);

    return true;
  }

  isGroundBodyInvalid(): boolean {
    return this.hasGroundBody === false;
  }

  updateCharacter(scaledDeltaSeconds: number) {
    if (scaledDeltaSeconds <= 0) {
      return;
    }

    this.lastDeltaTime = scaledDeltaSeconds;
    this.moveShape(this.shape, this.position, this.linearVelocity, scaledDeltaSeconds, this.activeContacts);
    this.updateSupportingContact(false);

    // TODO: handle impulse to the ground (relevant for dynamic ground)
  }

  extendedUpdateCharacter(scaledDeltaSeconds: number) {
    // update the velocity
    this.desiredVelocity.copy(this.linearVelocity);
    this.cancelVelocityTowardsSteepSlopes(this.linearVelocity, this.desiredVelocity);

    // remember old position
    this.oldPosition.copy(this.position);

    // track if on ground before update
    let groundToAir = this.isSupported();

    this.updateCharacter(scaledDeltaSeconds);

    if (this.isSupported()) {
      groundToAir = false;
    }

    // if becoming unsupported and should stick to floor, stick to floor
    if (groundToAir && !this.stickToFloorStepDown.isNearZero()) {
      // if not moving up, stick to floor

      positionDisplacement.subtractVectors(this.position, this.oldPosition);
      const upward_speed = positionDisplacement.dot(this.up) / scaledDeltaSeconds;

      if (upward_speed <= 1e-6) {
        this.stickToFloor(this.stickToFloorStepDown);
      }
    }

    // If walk stairs enabled
    const can_walk_stairs = !this.walkStairsStepUp.isNearZero();
    if (can_walk_stairs) {
      // Calculate how much we wanted to move horizontally

      desiredHorizontalStep.scaleVector(this.desiredVelocity, scaledDeltaSeconds);

      desiredStepVector.scaleVector(this.up, desiredHorizontalStep.dot(this.up));

      desiredHorizontalStep.subtractVectors(desiredHorizontalStep, desiredStepVector);
      const desiredHorizontalStepMagnitude = desiredHorizontalStep.length();

      if (desiredHorizontalStepMagnitude > 0) {
        // Calculate how much we moved horizontally

        achieved_horizontal_step.subtractVectors(this.position, this.oldPosition);

        achievedStepVector.scaleVector(this.up, achieved_horizontal_step.dot(this.up));

        achieved_horizontal_step.subtractVectors(achieved_horizontal_step, achievedStepVector);

        // Only count movement in the direction of the desired movement
        // (otherwise we find it ok if we're sliding downhill while we're trying to climb uphill)

        step_forward_normalized.scaleVector(desiredHorizontalStep, 1 / desiredHorizontalStepMagnitude);
        achieved_horizontal_step.scaleVector(
          step_forward_normalized,
          Math.max(0, achieved_horizontal_step.dot(step_forward_normalized))
        );
        const achieved_horizontal_step_len = achieved_horizontal_step.length();

        // If we didn't move as far as we wanted and we're against a slope that's too steep
        const did_not_move_far_enough = achieved_horizontal_step_len + 1.0e-4 < desiredHorizontalStepMagnitude;
        const can_walk_stairs = this.canWalkStairs(this.desiredVelocity);
        if (did_not_move_far_enough && can_walk_stairs) {
          // Calculate how much we should step forward
          // Note that we clamp the step forward to a minimum distance. This is done because at very high frame rates the delta time
          // may be very small, causing a very small step forward. If the step becomes small enough, we may not move far enough
          // horizontally to actually end up at the top of the step.

          step_forward.scaleVector(
            step_forward_normalized,
            Math.max(
              this.options.walkStairsMinStepForward,
              desiredHorizontalStepMagnitude - achieved_horizontal_step_len
            )
          );

          // Calculate how far to scan ahead for a floor. This is only used in case the floor normal at step_forward is too steep.
          // In that case an additional check will be performed at this distance to check if that normal is not too steep.
          // Start with the ground normal in the horizontal plane and normalizing it

          step_forward_test.negateVector(this.groundNormal);
          step_forward_test.addScaledToVector(step_forward_test, this.up, -step_forward_test.dot(this.up));
          step_forward_test.normalizedOr(step_forward_test, step_forward_normalized);

          // If this normalized vector and the character forward vector is bigger than a preset angle, we use the character forward vector instead of the ground normal
          // to do our forward test
          if (step_forward_test.dot(step_forward_normalized) < this.options.walkStairsCosAngleForwardContact) {
            step_forward_test.copy(step_forward_normalized);
          }

          // Calculate the correct magnitude for the test vector
          step_forward_test.scaleVector(step_forward_test, this.options.walkStairsStepForwardTest);

          this.walkStairs(
            scaledDeltaSeconds,
            this.walkStairsStepUp,
            step_forward,
            step_forward_test,
            this.walkStairsStepDownExtra
          );
        }
      }
    }
  }

  stickToFloor(inStepDown: Vec3): boolean {
    // try to find the floor
    const ignoredContacts = new Set<CharacterContact>();
    const contact = stickToFloorCastContact;
    contact.setDefaults();
    if (!this.getFirstContactForSweep(this.position, inStepDown, contact, ignoredContacts)) {
      // if no floor found, don't do anything
      return false;
    }

    // Calculate new position

    stepDownVector.scaleVector(inStepDown, contact.fraction);

    new_position.addVectors(this.position, stepDownVector);

    // move character
    this.moveToContact(new_position, contact);
    return true;
  }

  moveToContact(inPosition: Vec3, inContact: CharacterContact): void {
    // set new position
    this.position.copy(inPosition);

    // determine contacts

    this.linearVelocity.normalizedOr(movementDirection, this.zero);

    // TODO: okay to use this.contact here again, or should it be a new allocation?
    this.getContactsAtPosition(this.position, movementDirection, this.shape, this.contacts);

    // ensure that contact is marked as colliding
    let foundContact = false;
    for (const contact of this.contacts) {
      if (contact.bodyB === inContact.bodyB) {
        contact.hadCollision = true;
        foundContact = true;
        break;
      }
    }

    if (foundContact === false) {
      // if contact not found, add it
      const contact = CharacterContact.create(undefined, this.contacts);
      contact.setDefaults();
      contact.copy(inContact);
      contact.hadCollision = true;
    }

    this.copyActiveContact(this.contacts, this.activeContacts);
    this.updateSupportingContact(true);

    // #v-ifdef DEV
    // assert ground state is not in air
    if (this.groundState === GroundState.InAir) {
      throw new Error('CharacterController.moveToContact: groundState should not be InAir');
    }
    // #v-endif
  }

  cancelVelocityTowardsSteepSlopes(outVelocity: Vec3, inDesiredVelocity: Vec3) {
    const world = this.world;
    // If we're not pushing against a steep slope, return the desired velocity
    // Note: This is important as WalkStairs overrides the ground state to OnGround when its first check fails but the second succeeds
    if (this.groundState === GroundState.OnGround || this.groundState === GroundState.InAir) {
      outVelocity.copy(inDesiredVelocity);
      return;
    }

    desired_velocity.copy(inDesiredVelocity);
    for (const contact of this.activeContacts) {
      if (contact.hadCollision && this.isSlopeTooSteep(contact.surfaceNormal)) {
        // Note that we use the contact normal to allow for better sliding as the surface normal may be in the opposite direction of movement.

        normal.copy(contact.contactNormal);
        // Remove normal vertical component
        normal.addScaledToVector(normal, this.up, -normal.dot(this.up));
        // Cancel horizontal movement in opposite direction
        const dot = normal.dot(desired_velocity);
        if (dot < 0.0) {
          desired_velocity.addScaledToVector(desired_velocity, normal, -dot / normal.squaredLength());
        }
      }
    }

    outVelocity.copy(desired_velocity);
  }

  updateSupportingContact(inSkipContactVelocityCheck: boolean) {
    const world = this.world;

    // Flag contacts as having a collision if they're close enough but ignore contacts we're moving away from.
    // Note that if we did MoveShape before we want to preserve any contacts that it marked as colliding
    // iterate over active contacts
    for (const contact of this.activeContacts) {
      relative_velocity.subtractVectors(this.linearVelocity, contact.linearVelocity);

      if (
        !contact.wasDiscarded &&
        !contact.hadCollision &&
        contact.distance < 1e-3 /*this.settings.collisionTolerance*/ &&
        (inSkipContactVelocityCheck || contact.surfaceNormal.dot(relative_velocity) < 1e-4)
      ) {
        // if (this.validateContact(this.activeContact)) {
        contact.hadCollision = true;
        // } else {
        //   this.activeContact.wasDiscarded = true;
        // }
      }
    }

    // Calculate transform that takes us to character local space

    inv_transform.matrix.identity();
    inv_transform.fromInverseRotationAndTranslation(this.rotation, this.position);

    // Determine if we're supported or not
    let num_supported = 0;
    let num_sliding = 0;
    let num_avg_normal = 0;

    avg_normal.zero();

    avg_velocity.zero();

    let supporting_contact: CharacterContact | null = null;
    let max_cos_angle = -Number.MAX_VALUE;
    let deepest_contact: CharacterContact | null = null;
    let smallest_distance = Number.MAX_VALUE;

    // iterate over active contacts
    for (const contact of this.activeContacts) {
      if (contact.hadCollision) {
        // Calculate the angle between the plane normal and the up direction
        const cos_angle = contact.surfaceNormal.dot(this.up);

        // Find the deepest contact
        if (contact.distance < smallest_distance) {
          deepest_contact = contact;
          smallest_distance = contact.distance;
        }

        // If this contact is in front of our plane, we cannot be supported by it

        contact_position.transformVectorFromMat4(contact.position, inv_transform.matrix);

        if (this./*settings.*/ supportingVolume.getSignedDistance(contact_position) > 0) {
          continue;
        }

        // Find the contact with the normal that is pointing most upwards and store it
        if (max_cos_angle < cos_angle) {
          supporting_contact = contact;
          max_cos_angle = cos_angle;
        }

        // Check if this is a sliding or supported contact

        const is_supported =
          // this.settings.cosMaxSlopeAngle > noMaxSlopeAngle || cos_angle >= this.settings.cosMaxSlopeAngle;
          cosMaxSlopeAngle > noMaxSlopeAngle || cos_angle >= cosMaxSlopeAngle;

        if (is_supported) {
          num_supported++;
        } else {
          num_sliding++;
        }

        // If the angle between the two is less than 85 degrees we also use it to calculate the average normal
        if (cos_angle >= 0.08) {
          avg_normal.addVectors(avg_normal, contact.surfaceNormal);
          num_avg_normal++;

          // For static or dynamic objects or for contacts that don't support us just take the contact velocity
          const is_static_or_dynamic =
            contact.motionTypeB === BodyType.dynamic || contact.motionTypeB === BodyType.static;
          if (is_static_or_dynamic || !is_supported) {
            avg_velocity.addVectors(avg_velocity, contact.linearVelocity);
          } else {
            // TODO: For keyframed objects that support us calculate the velocity at our position rather than at the contact position so that we properly follow the object
          }
        }
      }
    }

    // Take either the most supporting contact or the deepest contact
    const bestContact = supporting_contact ? supporting_contact : deepest_contact;

    // Calculate average normal and velocity
    if (num_avg_normal >= 1) {
      this.groundNormal.normalizeVector(avg_normal);
      this.groundVelocity.scaleVector(avg_velocity, 1 / num_avg_normal);
    } else if (bestContact !== null) {
      this.groundNormal.copy(bestContact.surfaceNormal);
      this.groundVelocity.copy(bestContact.linearVelocity);
    } else {
      this.groundNormal.zero();
      this.groundVelocity.zero();
    }

    // Copy contact properties
    if (bestContact !== null) {
      this.hasGroundBody = true;
      this.groundBody = bestContact.bodyB;
      this.groundPosition.copy(bestContact.position);
    } else {
      this.hasGroundBody = false;
      this.groundBody = null;
      this.groundPosition.zero();
    }

    // Determine ground state
    if (num_supported > 0) {
      // We made contact with something that supports us
      this.groundState = GroundState.OnGround;
    } else if (num_sliding > 0) {
      deepest_contact_velocity.zero();

      if (deepest_contact !== null) {
        deepest_contact_velocity.copy(deepest_contact.linearVelocity);
      }

      relative_velocity.subtractVectors(this.linearVelocity, deepest_contact_velocity);

      if (this.up.dot(relative_velocity) > 1e-4) {
        // We cannot be on ground if we're moving upwards relative to the ground
        this.groundState = GroundState.OnSteepGround;
      } else {
        // If we're sliding down, we may actually be standing on multiple sliding contacts in such a way that we can't slide off, in this case we're also supported
        // Convert the contacts into constraints
        this.determineConstraints(this.contacts, this.lastDeltaTime, this.constraints);

        // Solve the displacement using these constraints, this is used to check if we didn't move at all because we are supported

        displacement.zero();

        time_simulated.value = 0;

        const ignored_contacts = new Set<CharacterContact>();

        down.negateVector(this.up);

        this.solveConstraints(down, 1.0, 1.0, this.constraints, ignored_contacts, time_simulated, displacement);

        // If we're blocked then we're supported, otherwise we're sliding
        const min_required_displacement_sq = squared(0.6 * this.lastDeltaTime);
        if (time_simulated.value < 0.001 || displacement.squaredLength() < min_required_displacement_sq) {
          this.groundState = GroundState.OnGround;
        } else {
          this.groundState = GroundState.OnSteepGround;
        }
      }
    } else {
      // Not supported by anything
      this.groundState = bestContact !== null ? GroundState.NotSupported : GroundState.InAir;
    }
  }

  canWalkStairs(inLinearVelocity: Vec3): boolean {
    const world = this.world;

    // We can only walk stairs if we're supported
    if (!this.isSupported()) {
      return false;
    }

    // Check if there's enough horizontal velocity to trigger a stair walk

    horizontal_velocity.addScaledToVector(inLinearVelocity, this.up, -inLinearVelocity.dot(this.up));

    if (horizontal_velocity.isNearZero(1e-6)) {
      return false;
    }

    // Check contacts for steep slopes
    for (const contact of this.activeContacts) {
      relative_velocity.subtractVectors(horizontal_velocity, contact.linearVelocity);

      if (
        contact.hadCollision &&
        contact.surfaceNormal.dot(relative_velocity) < 0.0 && // Pushing into the contact
        this.isSlopeTooSteep(contact.surfaceNormal) // Slope too steep
      ) {
        return true;
      }
    }

    return false;
  }

  walkStairs(inDeltaTime: number, inStepUp: Vec3, inStepForward: Vec3, inStepForwardTest: Vec3, inStepDownExtra: Vec3) {
    const world = this.world;

    // Move up

    up.copy(inStepUp);

    const dummy_ignored_contacts = new Set<CharacterContact>();

    const contact = walkStairsCastContact;
    contact.setDefaults();
    if (this.getFirstContactForSweep(this.position, up, contact, dummy_ignored_contacts)) {
      if (contact.fraction < 1e-6) {
        return false; // No movement, cancel
      }

      // Limit up movement to the first contact point
      up.scaleVector(up, contact.fraction);
    }

    up_position.addVectors(this.position, up);

    // Collect normals of steep slopes that we would like to walk stairs on.
    // We need to do this before calling MoveShape because it will update mActiveContacts.

    character_velocity.scaleVector(inStepForward, 1.0 / inDeltaTime);

    horizontal_velocity.addScaledToVector(character_velocity, this.up, -character_velocity.dot(this.up));

    // world.clearStructsWithAllocationId(this.steepSlopeNormals.allocationId);
    destroyAllInstancesInPool(this.steepSlopeNormals);
    for (const contact of this.activeContacts) {
      const had_collision = contact.hadCollision;

      relative_velocity.subtractVectors(horizontal_velocity, contact.linearVelocity);
      const is_pushing_into_contact = contact.surfaceNormal.dot(relative_velocity) < 0.0; // Pushing into the contact

      const is_slope_too_steep = this.isSlopeTooSteep(contact.surfaceNormal); // Slope too steep

      if (had_collision && is_pushing_into_contact && is_slope_too_steep) {
        Vec3.create(contact.surfaceNormal, this.steepSlopeNormals);
      }
    }

    if (this.steepSlopeNormals.length === 0) {
      return false; // No steep slopes, cancel
    }

    // Horizontal movement

    new_position.copy(up_position);
    this.moveShape(this.shape, new_position, character_velocity, inDeltaTime, null);

    horizontal_movement.subtractVectors(new_position, up_position);
    const horizontal_movement_sq = horizontal_movement.squaredLength();
    if (horizontal_movement_sq < 1e-8) {
      return false; // No movement, cancel
    }

    // Check if we made any progress towards any of the steep slopes, if not we just slid along the slope
    // so we need to cancel the stair walk or else we will move faster than we should as we've done
    // normal movement first and then stair walk.
    let made_progress = false;
    let max_dot = -0.05 * inStepForward.length();
    for (const normal of this.steepSlopeNormals) {
      const dot = normal.dot(horizontal_movement);
      if (dot < max_dot) {
        // We moved more than 5% of the forward step against a steep slope, accept this as progress
        made_progress = true;
        break;
      }
    }

    if (!made_progress) {
      return false;
    }

    // Move down towards the floor.
    // Note that we travel the same amount down as we travelled up with the specified extra

    down.subtractVectors(inStepDownExtra, up);
    if (!this.getFirstContactForSweep(new_position, down, contact, dummy_ignored_contacts)) {
      return false; // No floor found, we're in mid air, cancel stair walk
    }

    // Test for floor that will support the character
    if (this.isSlopeTooSteep(contact.surfaceNormal)) {
      // If no test position was provided, we cancel the stair walk
      if (inStepForwardTest.isNearZero()) {
        return false;
      }

      // Delta time may be very small, so it may be that we hit the edge of a step and the normal is too horizontal.
      // In order to judge if the floor is flat further along the sweep, we test again for a floor at inStepForwardTest
      // and check if the normal is valid there.

      test_position.copy(up_position);

      test_velocity.scaleVector(inStepForwardTest, 1.0 / inDeltaTime);

      this.moveShape(this.shape, test_position, test_velocity, inDeltaTime, null);
      const test_horizontal_movement_sq = up_position.squaredDistance(test_position);
      if (test_horizontal_movement_sq <= horizontal_movement_sq + 1e-8) {
        return false; // We didn't move any further than in the previous test
      }

      // Then sweep down
      const test_contact = walkStairsTestCastContact;
      test_contact.setDefaults();
      if (!this.getFirstContactForSweep(test_position, down, test_contact, dummy_ignored_contacts)) {
        return false;
      }

      if (this.isSlopeTooSteep(test_contact.surfaceNormal)) {
        return false;
      }
    }

    // Calculate new down position
    down.scaleVector(down, contact.fraction);
    new_position.addVectors(new_position, down);

    // Move the character to the new location
    this.moveToContact(new_position, contact);

    // Override ground state to 'on ground', it is possible that the contact normal is too steep, but in this case the inStepForwardTest has found a contact normal that is not too steep
    this.groundState = GroundState.OnGround;

    return true;
  }
}
