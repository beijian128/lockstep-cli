export const NoneFlag = 0;
export const AllFlag = ~(~0 << 31);

export function createBitFlags<T extends readonly string[]>(
  keys: T
): {
  [K in T[number] | "None" | "All"]: number;
} {
  const result: any = {};

  result["None"] = 0;
  result["All"] = ~0;

  let index = 0;
  for (const key of keys) {
    result[key] = 1 << index++;
  }

  return result;
}

export function shouldPairCollide(groupA: number, maskA: number, groupB: number, maskB: number): boolean {
  return (groupA & maskB) !== 0 && (groupB & maskA) !== 0;
}

export function shouldCollide(maskA: number, groupB: number): boolean {
  return (groupB & maskA) !== 0;
}

export function addFlag(flag: number, value: number): number {
  return flag | value;
}

export function removeFlag(flag: number, value: number): number {
  return flag & ~value;
}

export function toggleFlag(flag: number, value: number): number {
  return flag ^ value;
}

export function hasFlag(flag: number, value: number): boolean {
  return (flag & value) !== 0;
}

export function doesNotHaveFlag(flag: number, value: number): boolean {
  return (flag & value) === 0;
}

export function setFlags(...values: number[]): number {
  return values.reduce((acc, value) => acc | value, 0);
}
