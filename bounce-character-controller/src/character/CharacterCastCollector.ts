import { Body, BodyType, CastCollector, CastResult, Vec3 } from '@perplexdotgg/bounce';
import { CharacterContact } from './CharacterContact';
import { CharacterController } from './CharacterController';

const linearVelocity = Vec3.create();
const angularVelocity = Vec3.create();
const r = Vec3.create();
const momentArm = Vec3.create();
const zero = Vec3.create();

function fillContactPropertiesFromCast(
  // inCharacter: CharacterController,
  outContact: CharacterContact,
  inBody: Body,
  inUp: Vec3,
  inBaseTranslation: Vec3,
  inCollector: CharacterCastCollector,
  inResult: CastResult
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

// const contactCastCollectorProps = {
//   // from CollisionCollector
//   earlyOutFraction: Float64,
//   bodyId2: StructHandle,

//   // from CastShapeCollector
//   baseTranslation: Vec3,
//   displacement: Vec3,
//   up: Vec3,
// };

export class CharacterCastCollector extends CastCollector {
  initialEarlyOutFraction: number = 1.0 + Number.EPSILON;
  shouldEarlyOutFraction: number = -Number.MAX_VALUE;

  baseTranslation: Vec3;
  displacement: Vec3;
  up: Vec3;
  declare character: CharacterController;
  declare contact: CharacterContact;
  ignoredContacts: Set<CharacterContact>;
  tempContact: CharacterContact;

  constructor() {
    super();
    this.baseTranslation = Vec3.create();
    this.displacement = Vec3.create();
    this.up = Vec3.create();
    this.ignoredContacts = new Set<CharacterContact>();
    this.tempContact = CharacterContact.create();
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
    return this.earlyOutFraction;
  }

  getPositiveEarlyOutFraction(): number {
    return Math.max(Number.MIN_VALUE, this.earlyOutFraction);
  }

  initialize(
    inCharacter: CharacterController,
    inDisplacement: Vec3,
    inUp: Vec3,
    inIgnoredContacts: Set<CharacterContact>,
    inBaseTranslation: Vec3,
    contact: CharacterContact
  ): void {
    this.character = inCharacter;
    this.contact = contact;
    this.displacement.copy(inDisplacement);
    this.up.copy(inUp);
    this.ignoredContacts = inIgnoredContacts;
    this.baseTranslation.copy(inBaseTranslation);
  }

  addMiss(): void {}

  addHit(inResult: CastResult) {
    // const contacts = this.character.contacts;

    // Should not have gotten here without a lower fraction
    // debugger;
    // TODO: jolt has this as >= , but we get errors with that since it's possible to get the same fraction multiple times
    // if (inResult.fraction > this.contact.fraction) {
    //   throw new Error('Should not have gotten here without a lower fraction');
    // }

    // Ignore collisions at fraction = 0
    // Ignore penetrations that we're moving away from

    // const debugSweepContact: DebugSweepContact = {
    //   bodyBId: this.bodyId2,
    //   contactFraction: inResult.fraction,
    //   earlyOutFraction: this.earlyOutFraction,
    //   hasIntersection: 0,
    //   paddingA: 0,
    //   paddingB: 0,
    //   penetrationAxisMagnitude: inResult.penetration,
    //   contactPointA: inResult.contactPointA.toArray(),
    // };
    // this.character.debugSweepContacts.push(debugSweepContact);

    if (inResult.fraction > 0.0 && inResult.normalA.dot(this.displacement) > 0.0) {
      // if (inResult.fraction > 0.0 && inResult.normalB.dot(this.displacement) > 0.0) {
      // Test if this contact should be ignored
      for (const contact of this.ignoredContacts) {
        // TODO: add condition && contact.subShapeID === inResult.subShapeID2
        if (contact.bodyB === this.body2) {
          return;
        }
      }

      // TODO handle sensor

      // add contact

      // TODO: is it safe to use world.bodies here? maybe character should have its own bodies allocation?

      const body = this.body2;
      if (body === null) {
        throw new Error('ContactCollector.addHit: bodyB is null in collision result');
      }

      fillContactPropertiesFromCast(
        // this.character,
        contact,
        body,
        this.up,
        this.baseTranslation,
        this,
        inResult
      );
      contact.fraction = inResult.fraction;
      contact.bodyB = this.body2;
      contact.subShapeIdB = inResult.subShapeIdB;

      // Check if the contact that will make us penetrate more than the allowed tolerance
      if (
        contact.distance + contact.contactNormal.dot(this.displacement) <
        -1.0e-3 // -this.character.settings.collisionTolerance
        // && this.validateContact(contact)
      ) {
        // CharacterContact.create(contact, this.contact);
        this.contact.copy(contact);
        this.updateEarlyOutFraction(contact.fraction);
      }
    }
  }
}

const contact = CharacterContact.create();
