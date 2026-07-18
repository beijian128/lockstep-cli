import { createClass, NumberType, props } from "monomorph";

export const enum SpringMode {
  UseFrequency,
  UseStiffness,
}

const springProps = props({
  mode: NumberType(SpringMode.UseFrequency),
  damping: 0,
  frequency: 0,
  stiffness: 0,
});

export class Spring extends createClass<Spring>()(springProps) {
  hasStiffness(): boolean {
    return this.frequency > 0;
  }

  isValid(): boolean {
    return this.frequency >= 0 && this.damping >= 0 && this.stiffness >= 0;
  }
}
