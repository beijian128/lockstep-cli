import { createClass, props } from 'monomorph';


const dyingOrangeGuyProps = props({
  explodeAtS: 0,
});

export default class DyingOrangeGuy extends createClass<DyingOrangeGuy>()(dyingOrangeGuyProps) {}
