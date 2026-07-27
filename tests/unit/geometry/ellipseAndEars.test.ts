import { describe, expect, it } from "vitest";
import { computeEarPositions } from "../../../src/simulation/geometry/ears";
import {
  pointInEllipse,
  segmentIntersectsEllipse,
} from "../../../src/simulation/geometry/ellipse";

describe("oriented ellipse geometry", () => {
  const ellipse = {
    center: { x: 2, y: 2 },
    radiusX: 2,
    radiusY: 1,
    orientationRad: Math.PI / 2,
  };

  it("checks points after applying body orientation", () => {
    expect(pointInEllipse({ x: 2, y: 3.5 }, ellipse)).toBe(true);
    expect(pointInEllipse({ x: 3.5, y: 2 }, ellipse)).toBe(false);
  });

  it("detects a segment passing through the ellipse", () => {
    expect(
      segmentIntersectsEllipse(
        { start: { x: 2, y: -1 }, end: { x: 2, y: 5 } },
        ellipse,
      ),
    ).toBe(true);
    expect(
      segmentIntersectsEllipse(
        { start: { x: 5, y: -1 }, end: { x: 5, y: 5 } },
        ellipse,
      ),
    ).toBe(false);
  });
});

describe("ear positions", () => {
  it("places left and right ears independently from body orientation", () => {
    const ears = computeEarPositions({
      position: { x: 4, y: 3 },
      orientationRad: 0,
      earOffset: 0.1,
    });

    expect(ears.left.x).toBeCloseTo(4);
    expect(ears.left.y).toBeCloseTo(2.9);
    expect(ears.right.x).toBeCloseTo(4);
    expect(ears.right.y).toBeCloseTo(3.1);
  });

  it("rejects an invalid ear offset", () => {
    expect(() =>
      computeEarPositions({
        position: { x: 0, y: 0 },
        orientationRad: 0,
        earOffset: -0.1,
      }),
    ).toThrow(RangeError);
  });
});
