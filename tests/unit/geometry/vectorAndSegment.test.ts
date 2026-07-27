import { describe, expect, it } from "vitest";
import {
  distance,
  normalize,
  rotateClockwise,
} from "../../../src/simulation/geometry/vector";
import {
  segmentIntersectionPoint,
  segmentsIntersect,
} from "../../../src/simulation/geometry/segment";

describe("vector geometry", () => {
  it("measures distance in world units", () => {
    expect(distance({ x: 1, y: 1 }, { x: 4, y: 5 })).toBe(5);
  });

  it("normalizes non-zero vectors and rejects zero vectors", () => {
    expect(normalize({ x: 3, y: 4 })).toEqual({ x: 0.6, y: 0.8 });
    expect(normalize({ x: 0, y: 0 })).toBeNull();
  });

  it("rotates clockwise in the screen-aligned coordinate system", () => {
    const rotated = rotateClockwise({ x: 1, y: 0 }, Math.PI / 2);
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(1);
  });
});

describe("segment geometry", () => {
  it("detects a crossing and returns its point", () => {
    const first = { start: { x: 0, y: 0 }, end: { x: 4, y: 4 } };
    const second = { start: { x: 0, y: 4 }, end: { x: 4, y: 0 } };

    expect(segmentsIntersect(first, second)).toBe(true);
    expect(segmentIntersectionPoint(first, second)).toEqual({ x: 2, y: 2 });
  });

  it("detects collinear overlap without inventing a unique point", () => {
    const first = { start: { x: 0, y: 0 }, end: { x: 4, y: 0 } };
    const second = { start: { x: 2, y: 0 }, end: { x: 6, y: 0 } };

    expect(segmentsIntersect(first, second)).toBe(true);
    expect(segmentIntersectionPoint(first, second)).toBeNull();
  });

  it("rejects separated segments", () => {
    expect(
      segmentsIntersect(
        { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } },
        { start: { x: 2, y: 0 }, end: { x: 3, y: 0 } },
      ),
    ).toBe(false);
  });
});
