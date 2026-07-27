import type { Body } from "../../domain/entities/entities";
import type { Vec2 } from "../../domain/shared/types";

export interface EarPositions {
  left: Vec2;
  right: Vec2;
}

export function computeEarPositions(
  body: Pick<Body, "position" | "orientationRad" | "earOffset">,
): EarPositions {
  if (!Number.isFinite(body.earOffset) || body.earOffset < 0) {
    throw new RangeError("Ear offset must be a finite non-negative number.");
  }

  const leftX = Math.sin(body.orientationRad) * body.earOffset;
  const leftY = -Math.cos(body.orientationRad) * body.earOffset;

  return {
    left: {
      x: body.position.x + leftX,
      y: body.position.y + leftY,
    },
    right: {
      x: body.position.x - leftX,
      y: body.position.y - leftY,
    },
  };
}
