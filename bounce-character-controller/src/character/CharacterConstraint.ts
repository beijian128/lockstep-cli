import { BooleanType, createClass, ChildType, NumberType, props } from 'monomorph';
import { CharacterContact } from './CharacterContact';
import { Vec3 } from '@perplexdotgg/bounce';
import { CharacterPlane } from './CharacterPlane';

const characterConstraintProps = props({
  contact: ChildType(CharacterContact, undefined, true),
  toi: NumberType(0, true),
  projectedVelocity: NumberType(0, true),
  linearVelocity: ChildType(Vec3, undefined, true),
  plane: ChildType(CharacterPlane, undefined, true),
  isSteepSlope: BooleanType(false, true),
});

export class CharacterConstraint extends createClass<CharacterConstraint>()(characterConstraintProps) {
  copy(other: CharacterConstraint) {
    this.contact.copy(other.contact);
    this.toi = other.toi;
    this.projectedVelocity = other.projectedVelocity;
    this.linearVelocity.copy(other.linearVelocity);
    this.plane.normal.copy(other.plane.normal);
    this.plane.distance = other.plane.distance;
    this.isSteepSlope = other.isSteepSlope;
    return this;
  }

  setDefaults(): void {
    this.contact.setDefaults();
    this.toi = 0;
    this.projectedVelocity = 0;
    this.linearVelocity.zero();
    this.plane.normal.set({ x: 0, y: 1, z: 0 });
    this.plane.distance = 0;
    this.isSteepSlope = false;
  }
}
