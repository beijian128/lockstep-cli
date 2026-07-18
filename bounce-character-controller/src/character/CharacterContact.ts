import { Body, BodyType, Vec3 } from '@perplexdotgg/bounce';
import {
  BooleanType,
  createClass,
  LazyReferenceType,
  ChildType,
  NumberType,
  PropertyDefinitionReference,
  props,
} from 'monomorph';

const characterContactProps = props({
  position: ChildType(Vec3, undefined, true),
  linearVelocity: ChildType(Vec3, undefined, true),
  contactNormal: ChildType(Vec3, undefined, true),
  surfaceNormal: ChildType(Vec3, undefined, true),
  distance: NumberType(0, true),
  fraction: NumberType(0, true),
  bodyB: LazyReferenceType((() => Body) as () => never) as PropertyDefinitionReference<Body | null, true>,
  subShapeIdB: NumberType(0, true),
  motionTypeB: NumberType(0, true),
  hadCollision: BooleanType(false, true),
  wasDiscarded: BooleanType(false, true),
  canPushCharacter: BooleanType(false, true),
});

export class CharacterContact extends createClass<CharacterContact>()(characterContactProps) {
  copy(other: CharacterContact) {
    this.position.copy(other.position);
    this.linearVelocity.copy(other.linearVelocity);
    this.contactNormal.copy(other.contactNormal);
    this.surfaceNormal.copy(other.surfaceNormal);
    this.distance = other.distance;
    this.fraction = other.fraction;
    this.bodyB = other.bodyB;
    this.subShapeIdB = other.subShapeIdB;
    this.motionTypeB = other.motionTypeB;
    this.hadCollision = other.hadCollision;
    this.wasDiscarded = other.wasDiscarded;
    this.canPushCharacter = other.canPushCharacter;
    return this;
  }

  setDefaults() {
    this.position.zero();
    this.linearVelocity.zero();
    this.contactNormal.zero();
    this.surfaceNormal.zero();
    this.distance = 0;
    this.fraction = 0;
    this.bodyB = null;
    this.subShapeIdB = 0;
    this.motionTypeB = BodyType.static;
    this.hadCollision = false;
    this.wasDiscarded = false;
    this.canPushCharacter = true;
  }

  toObject() {
    return {
      position: this.position.toObject(),
      linearVelocity: this.linearVelocity.toObject(),
      contactNormal: this.contactNormal.toObject(),
      surfaceNormal: this.surfaceNormal.toObject(),
      distance: this.distance,
      fraction: this.fraction,
      bodyB: this.bodyB,
      subShapeIdB: this.subShapeIdB,
      motionTypeB: this.motionTypeB,
      hadCollision: this.hadCollision,
      wasDiscarded: this.wasDiscarded,
      canPushCharacter: this.canPushCharacter,
    };
  }
}
