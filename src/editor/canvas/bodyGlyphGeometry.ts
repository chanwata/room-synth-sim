import type { Vec2 } from "../../domain/shared/types";

export interface BodyGlyphGeometry {
  headCenter: Vec2;
  torsoCenter: Vec2;
  directionNotch: readonly [Vec2, Vec2, Vec2];
  performerMark: readonly [Vec2, Vec2, Vec2, Vec2];
}

export const bodyGlyphMetrics = {
  headRadius: 9.5,
  torsoRadius: 13.5,
  monitoredRadius: 27,
  selectedRadius: 32,
} as const;

function orientedPoint(
  center: Vec2,
  orientationRad: number,
  forwardPixels: number,
  leftPixels: number,
): Vec2 {
  return {
    x:
      center.x +
      Math.cos(orientationRad) * forwardPixels +
      Math.sin(orientationRad) * leftPixels,
    y:
      center.y +
      Math.sin(orientationRad) * forwardPixels -
      Math.cos(orientationRad) * leftPixels,
  };
}

export function createBodyGlyphGeometry(
  center: Vec2,
  orientationRad: number,
): BodyGlyphGeometry {
  const torsoCenter = orientedPoint(center, orientationRad, -13, 0);

  return {
    headCenter: { ...center },
    torsoCenter,
    directionNotch: [
      orientedPoint(center, orientationRad, 10.5, 0),
      orientedPoint(center, orientationRad, 3.2, 3.1),
      orientedPoint(center, orientationRad, 3.2, -3.1),
    ],
    performerMark: [
      orientedPoint(torsoCenter, orientationRad, 3.2, 3.2),
      orientedPoint(torsoCenter, orientationRad, -3.2, 3.2),
      orientedPoint(torsoCenter, orientationRad, -3.2, -3.2),
      orientedPoint(torsoCenter, orientationRad, 3.2, -3.2),
    ],
  };
}
