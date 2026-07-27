import { describe, expect, it } from "vitest";
import {
  createWallsFromPolygon,
  standardMaterialPresets,
} from "../../../src/domain/room/room";

describe("room domain", () => {
  it("creates one closed wall per polygon edge", () => {
    const walls = createWallsFromPolygon(
      "room-1",
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 0, y: 3 },
      ],
      standardMaterialPresets[0],
    );

    expect(walls).toHaveLength(3);
    expect(walls[2]?.end).toEqual({ x: 0, y: 0 });
    expect(walls.every((wall) => wall.enabled)).toBe(true);
  });
});
