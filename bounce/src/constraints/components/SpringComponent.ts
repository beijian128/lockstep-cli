import { createClass, NumberType, props } from "monomorph";
import { squared } from "../../math/scalarHelpers";

const springComponentProps = props({
  bias: 0,
  softness: 0,
});

export class SpringComponent extends createClass<SpringComponent>()(springComponentProps) {
  getBias(lambda: number): number {
    return this.softness * lambda + this.bias;
  }

  isActive(): boolean {
    return this.softness !== 0;
  }

  setupSpringProperties(
    deltaTime: number,
    inverseEffectiveMass: number,
    bias: number,
    constraint: number,
    stiffness: number,
    damping: number
  ): number {
    this.softness = 1 / (deltaTime * (damping * deltaTime * stiffness));
    this.bias = bias + deltaTime * stiffness * this.softness * constraint;
    return 1 / (inverseEffectiveMass + this.softness);
  }

  setupSpringPropertiesWithBias(bias: number): void {
    this.bias = bias;
    this.softness = 0;
  }

  setupWithFrequency(
    deltaTime: number,
    inverseEffectiveMass: number,
    bias: number,
    constraint: number,
    frequency: number,
    damping: number
  ): number {
    const effectiveMass = 1 / inverseEffectiveMass;
    if (frequency > 0) {
      const omega = 2 * Math.PI * frequency;
      const k = effectiveMass * squared(omega);
      const c = 2 * effectiveMass * damping * omega;
      return this.setupSpringProperties(deltaTime, inverseEffectiveMass, bias, constraint, k, c);
    } else {
      this.setupSpringPropertiesWithBias(bias);
      return effectiveMass;
    }
  }

  setupWithStiffness(
    deltaTime: number,
    inverseEffectiveMass: number,
    bias: number,
    constraint: number,
    stiffness: number,
    damping: number
  ): number {
    if (stiffness > 0) {
      return this.setupSpringProperties(deltaTime, inverseEffectiveMass, bias, constraint, stiffness, damping);
    } else {
      this.setupSpringPropertiesWithBias(bias);
      return 1 / inverseEffectiveMass;
    }
  }
}
