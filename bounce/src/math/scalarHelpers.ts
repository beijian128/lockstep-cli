export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(min, value), max);
}

export function isClose(a: number, b: number, epsilon: number = 1e-10) {
  return Math.abs(a - b) < epsilon;
}

export function squared(value: number) {
  return value * value;
}

export function degreesToRadians(degrees: number) {
  return degrees * (Math.PI / 180);
}

export function average(a: number, b: number) {
  return (a + b) * 0.5;
}

export function equals(a: number, b: number, tolerance: number = 1e-6) {
  return Math.abs(a - b) < tolerance;
}

export function isPowerOf2(value: number): boolean {
  return Math.log2(value) % 1 === 0;
}

export const negativeOnePi = -1 * Math.PI;
export const negativeTwoPi = -2 * Math.PI;
export const positiveOnePi = +1 * Math.PI;
export const positiveTwoPi = +2 * Math.PI;

/**
 * Normalize an angle to be in the interval [-π, +π].
 * - slow for large angles
 * - fast for small angles
 * - guaranteed to return an angle in the interval [-π, +π]
 * - raises an exception for NaN or -/+ Infinity
 */
export function normalizeBetweenMinusPiAndPi(angle: number): number {
  if (Number.isFinite(angle) === false) {
    throw new Error(`expected finite angle, got ${angle} instead`);
  }

  let result = angle;

  // case: angle is less than -π
  if (angle < negativeOnePi) {
    while (result <= negativeOnePi) {
      result += positiveTwoPi;
    }
  }
  // case: angle is greater than +π
  else if (angle > positiveOnePi) {
    while (result >= positiveOnePi) {
      result += negativeTwoPi;
    }
  }

  return result;
}

export function computeClosestPowersOfTwo(n: number): { previous: number; next: number } {
  if (n < 1) {
    throw new Error("n must be positive");
  }

  // If n is already a power of two
  if ((n & (n - 1)) === 0) {
    return { previous: n, next: n };
  }

  // Previous power of two (most significant bit)
  const previous = 1 << Math.floor(Math.log2(n));

  // Next power of two
  const next = 1 << Math.ceil(Math.log2(n));

  return { previous, next };
}
