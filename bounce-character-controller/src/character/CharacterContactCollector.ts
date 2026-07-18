import { Body, BodyType, CollisionCollector, CollisionResult, Vec3 } from '@perplexdotgg/bounce';
import { CharacterController } from './CharacterController';
import { type PoolClass } from 'monomorph';
import { CharacterContact } from './CharacterContact';

const linearVelocity = Vec3.create();
const angularVelocity = Vec3.create();
const r = Vec3.create();
const momentArm = Vec3.create();
const zero = Vec3.create();

function fillContactPropertiesFromCollision(
  // inCharacter: CharacterController,
  outContact: CharacterContact,
  inBody: Body,
  inUp: Vec3,
  inBaseTranslation: Vec3,
  inCollector: CharacterContactCollector,
  inResult: CollisionResult
) {
  zero.zero();

  // Get adjusted body velocity
  // inCharacter.getAdjustedBodyVelocity(inBody, linear_velocity, angular_velocity);
  if (inBody.type !== BodyType.static) {
    linearVelocity.copy(inBody.linearVelocity);
    angularVelocity.copy(inBody.angularVelocity);
  } else {
    linearVelocity.zero();
    angularVelocity.zero();
  }

  // position
  // vec3.add(outContact.position, inBaseTranslation, inResult.contactPointB);
  outContact.position.addVectors(inBaseTranslation, inResult.contactPointA);

  // linear velocity
  r.subtractVectors(outContact.position, inBody.position); // TODO: get COM position
  momentArm.crossVectors(angularVelocity, r);
  outContact.linearVelocity.addVectors(linearVelocity, momentArm);

  // contact normal
  inResult.normalA.normalizedOr(outContact.contactNormal, zero);
  outContact.contactNormal.negateVector(outContact.contactNormal);

  // surface normal
  inBody.computeWorldSpaceSurfaceNormal(outContact.surfaceNormal, outContact.position, inResult.subShapeIdB);

  if (outContact.contactNormal.dot(outContact.surfaceNormal) < 0) {
    outContact.surfaceNormal.negateVector(outContact.surfaceNormal); // Flip surface normal if we're hitting a back face
  }
  if (outContact.contactNormal.dot(inUp) > outContact.surfaceNormal.dot(inUp)) {
    outContact.surfaceNormal.copy(outContact.contactNormal); // Replace surface normal with contact normal if the contact normal is pointing more upwards
  }

  // distance
  outContact.distance = -inResult.penetration;
  // outContact.distance = inResult.penetrationDepth;

  // body id b
  outContact.bodyB = inCollector.body2;

  // TODO sub shape id b

  // motion type b
  outContact.motionTypeB = inBody.type;

  // TODO sensor

  // TODO user data

  // TODO material

  // TODO defaults
  outContact.hadCollision = false;
  outContact.wasDiscarded = false;
  outContact.canPushCharacter = true;
}

export class CharacterContactCollector extends CollisionCollector {
  initialEarlyOutFraction: number = Number.MAX_VALUE;
  shouldEarlyOutFraction: number = -Number.MAX_VALUE;

  baseTranslation: Vec3;
  up: Vec3;
  maxHits: number;
  hitReductionCosMaxAngle: number;
  maxHitsExceeded: boolean;
  declare characterController: CharacterController;
  declare contacts: PoolClass<CharacterContact>;

  constructor() {
    super();
    this.baseTranslation = Vec3.create();
    this.up = Vec3.create();
    this.maxHits = 0;
    this.hitReductionCosMaxAngle = -1.0; // Default to no reduction
    this.maxHitsExceeded = false;
  }

  reset() {
    super.reset();
    this.earlyOutFraction = this.initialEarlyOutFraction;
    return this;
  }

  updateEarlyOutFraction(inFraction: number): void {
    if (inFraction <= this.earlyOutFraction) {
      this.earlyOutFraction = inFraction;
    }
  }

  resetEarlyOutFraction(inFraction?: number): void {
    inFraction = inFraction ?? this.initialEarlyOutFraction;
    this.earlyOutFraction = inFraction;
  }

  forceEarlyOut(): void {
    this.earlyOutFraction = this.shouldEarlyOutFraction;
  }

  shouldEarlyOut(): boolean {
    return this.earlyOutFraction <= this.shouldEarlyOutFraction;
  }

  getEarlyOutFraction(): number {
    // return this.earlyOutFraction; // TODO: had some bugs with early exits with this, but it is the one in the reference code
    return this.initialEarlyOutFraction;
  }

  getPositiveEarlyOutFraction(): number {
    return Math.max(Number.MIN_VALUE, this.earlyOutFraction);
  }

  initialize(
    inCharacter: CharacterController,
    inMaxHits: number,
    inHitReductionCosMaxAngle: number,
    inUp: Vec3,
    inBaseTranslation: Vec3,
    outContacts: PoolClass<CharacterContact>
  ) {
    this.characterController = inCharacter;
    this.contacts = outContacts;
    // this.maxHits = inMaxHits;
    this.maxHits = 100; // TODO: fix this to be dynamic
    this.hitReductionCosMaxAngle = inHitReductionCosMaxAngle;
    this.up.copy(inUp);
    this.baseTranslation.copy(inBaseTranslation);
    this.maxHitsExceeded = false;
  }

  addMiss(): void {}

  addHit(inResult: CollisionResult) {
    // const contact_i = CharacterContact.global(this.world, 'ContactCollector.addHit.contact_i');
    // const contact_j = CharacterContact.global(this.world, 'ContactCollector.addHit.contact_j');

    // // If we exceed our contact limit, try to clean up near-duplicate contacts
    // if (this.contacts.structCount === this.maxHits) {
    //   let contactIds: number[] = [];
    //   for (const id of this.contacts.allocationIds) {
    //     contactIds.push(id);
    //   }

    //   const removedIds = [];

    //   // Flag that we hit this code path
    //   this.maxHitsExceeded = true;

    //   // Check if we can do reduction
    //   if (this.hitReductionCosMaxAngle > -1.0) {
    //     // Loop all contacts and find similar contacts
    //     for (let i = contactIds.length - 1; i >= 0; --i) {
    //       const id_i = contactIds[i];
    //       this.contacts.setView(id_i);
    //       contact_i.copy(this.contacts);

    //       for (let j = i - 1; j >= 0; --j) {
    //         const id_j = contactIds[j];
    //         this.contacts.setView(id_j);
    //         contact_j.copy(this.contacts);

    //         if (
    //           contact_i.bodyBId === contact_j.bodyBId && // Same body
    //           contact_i.contactNormal.dot(contact_j.contactNormal) > this.hitReductionCosMaxAngle // Very similar contact normals
    //         ) {
    //           // Remove the contact with the biggest distance
    //           const i_is_last = i === contactIds.length - 1;
    //           if (contact_i.distance > contact_j.distance) {
    //             // Remove i
    //             if (!i_is_last) {
    //               contactIds = contactIds.filter(id => id !== id_i);
    //               removedIds.push(id_i);
    //             }

    //             // Break out of the loop, i is now an element that we already processed
    //             break;
    //           } else {
    //             // Remove j
    //             contactIds = contactIds.filter(id => id !== id_j);
    //             removedIds.push(id_j);

    //             // If i was the last element, we just moved it into position j. Break out of the loop, we'll see it again later.
    //             if (i_is_last) {
    //               break;
    //             }
    //           }
    //         }
    //       }
    //     }
    //   }

    //   // remove the ids from contacts
    //   for (const id of removedIds) {
    //     this.contacts.root.allocation.removeStruct(this.world, id);
    //   }

    //   if (contactIds.length === this.maxHits) {
    //     // There are still too many hits, give up!
    //     this.forceEarlyOut();
    //     return;
    //   }
    // }

    // add contact
    const contact = CharacterContact.create(undefined, this.contacts);
    contact.setDefaults();

    // TODO: is it safe to use world.bodies here? maybe character should have its own bodies allocation?
    const body = inResult.bodyB;
    if (body === null) {
      debugger;
      throw new Error('ContactCollector.addHit: bodyB is null in collision result');
    }
    fillContactPropertiesFromCollision(contact, body, this.up, this.baseTranslation, this, inResult);
    contact.fraction = 0.0;

    // if (this.characterController?.options.debugRenderer) {
    //   if (this.characterController?.options.render.contactPoint) {
    //     this.characterController.options.debugRenderer.drawShape({
    //       type: 'point',
    //       point: contact.position,
    //       color: 'red',
    //       group: 'character-contact-point',
    //       radius: 0.1,
    //       maxCount: 50,
    //       material: { type: 'basic', parameters: {} },
    //     });
    //   }

    //   if (this.characterController?.options.render.contactNormal) {
    //     this.characterController.options.debugRenderer.drawShape({
    //       type: 'arrow',
    //       origin: contact.position,
    //       direction: contact.contactNormal,
    //       color: 'blue',
    //       group: 'character-contact-normal',
    //       radius: 0.02,
    //       length: 1,
    //       maxCount: 50,
    //       material: { type: 'basic', parameters: {} },
    //     });
    //   }
    // }
  }
}
