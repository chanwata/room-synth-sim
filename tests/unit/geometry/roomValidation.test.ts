import { describe, expect, it } from "vitest";
import { validateRoomPolygon } from "../../../src/simulation/geometry/roomValidation";

describe("room polygon validation", () => {
  it("accepts a normal room", () => {
    expect(
      validateRoomPolygon([
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 8, y: 6 },
        { x: 0, y: 6 },
      ]),
    ).toEqual([]);
  });

  it("rejects non-finite and self-intersecting geometry", () => {
    expect(
      validateRoomPolygon([
        { x: 0, y: 0 },
        { x: Number.NaN, y: 1 },
        { x: 2, y: 0 },
      ]).map((issue) => issue.code),
    ).toContain("NON_FINITE_VERTEX");

    expect(
      validateRoomPolygon([
        { x: 0, y: 0 },
        { x: 4, y: 4 },
        { x: 0, y: 4 },
        { x: 4, y: 0 },
      ]).map((issue) => issue.code),
    ).toContain("SELF_INTERSECTION");
  });

  it("warns about extreme size without rejecting unlimited dimensions", () => {
    const issues = validateRoomPolygon([
      { x: 0, y: 0 },
      { x: 2_000, y: 0 },
      { x: 2_000, y: 6 },
      { x: 0, y: 6 },
    ]);

    expect(issues).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "EXTREME_LARGE_SIZE",
      }),
    ]);
  });
});
