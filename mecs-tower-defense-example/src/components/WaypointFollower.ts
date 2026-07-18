import { Vec3 } from '@perplexdotgg/bounce';
import { createClass, props } from 'monomorph';

const waypointFollowerProps = props({
  waypointIndex: 0,
  normalizedDirection: Vec3,
});

export default class WaypointFollower extends createClass<WaypointFollower>()(waypointFollowerProps) {}
