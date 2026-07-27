import { describe, expect, it } from "vitest";
import {
  pointInPolygon,
  polygonArea,
  polygonBounds,
  polygonSelfIntersects,
} from "../../../src/simulation/geometry/polygon";

const rectangle = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 0, y: 6 },
];

describe("polygon geometry", () => {
  it("computes area and bounds", () => {
    expect(polygonArea(rectangle)).toBe(48);
    expect(polygonBounds(rectangle)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 8,
      maxY: 6,
      width: 8,
      height: 6,
    });
  });

  it("treats the polygon boundary as inside", () => {
    expect(pointInPolygon({ x: 4, y: 3 }, rectangle)).toBe(true);
    expect(pointInPolygon({ x: 8, y: 3 }, rectangle)).toBe(true);
    expect(pointInPolygon({ x: 9, y: 3 }, rectangle)).toBe(false);
  });

  it("detects a self-intersecting room", () => {
    expect(
      polygonSelfIntersects([
        { x: 0, y: 0 },
        { x: 4, y: 4 },
        { x: 0, y: 4 },
        { x: 4, y: 0 },
      ]),
    ).toBe(true);
    expect(polygonSelfIntersects(rectangle)).toBe(false);
  });
});
