import { Vec3 } from '@perplexdotgg/bounce';
import { createClass, ChildType, NumberType, props } from 'monomorph';

const characterPlaneProps = props({
  normal: ChildType(Vec3, undefined, true),
  distance: NumberType(0, true),
});

export class CharacterPlane extends createClass<CharacterPlane>()(characterPlaneProps) {
  getSignedDistance(point: Vec3): number {
    return point.dot(this.normal) + this.distance;
  }
}
