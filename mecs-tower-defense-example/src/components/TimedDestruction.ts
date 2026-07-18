import { createClass, props } from 'monomorph';

const timedDestructionProps = props({
  removalTimeS: 0,
});

export default class TimedDestruction extends createClass<TimedDestruction>()(timedDestructionProps) {}