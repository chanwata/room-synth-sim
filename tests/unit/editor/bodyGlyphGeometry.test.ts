import { describe, expect, it } from "vitest";
import {
  bodyGlyphMetrics,
  createBodyGlyphGeometry,
} from "../../../src/editor/canvas/bodyGlyphGeometry";

describe("monochrome body glyph geometry", () => {
  it("places the torso behind the head and cuts the facing direction forward", () => {
    const geometry = createBodyGlyphGeometry({ x: 100, y: 80 }, 0);

    expect(geometry.headCenter).toEqual({ x: 100, y: 80 });
    expect(geometry.torsoCenter).toEqual({ x: 87, y: 80 });
    expect(geometry.directionNotch[0]).toEqual({ x: 110.5, y: 80 });
    expect(geometry.performerMark).toHaveLength(4);
  });

  it("rotates every semantic mark with the body orientation", () => {
    const geometry = createBodyGlyphGeometry(
      { x: 100, y: 80 },
      Math.PI / 2,
    );

    expect(geometry.torsoCenter.x).toBeCloseTo(100);
    expect(geometry.torsoCenter.y).toBeCloseTo(67);
    expect(geometry.directionNotch[0]?.x).toBeCloseTo(100);
    expect(geometry.directionNotch[0]?.y).toBeCloseTo(90.5);
    expect(bodyGlyphMetrics.selectedRadius).toBeGreaterThan(
      bodyGlyphMetrics.monitoredRadius,
    );
  });
});
