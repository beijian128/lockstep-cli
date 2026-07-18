import { createClass, props } from 'monomorph';

const orangeGuyProps = props({
  spawnedAtS: 0,
});

export default class OrangeGuy extends createClass<OrangeGuy>()(orangeGuyProps) {}
