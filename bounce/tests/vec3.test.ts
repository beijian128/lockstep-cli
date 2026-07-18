import { describe, it, expect } from "vitest";
import { Vec3 } from "../src";

describe("Vec3", () => {
  it("should create a Vec3 instance", () => {
    const position = Vec3.create();
    expect(position).toBeInstanceOf(Vec3);
    expect(position.x).toBe(0);
    expect(position.y).toBe(0);
    expect(position.z).toBe(0);
  });
});
