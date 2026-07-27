import type { Body } from "../../domain/entities/entities";
import type { ProjectSnapshot } from "../../domain/project/project";
import type { Vec2 } from "../../domain/shared/types";
import { pointInPolygon } from "../geometry/polygon";
import { distance, rotateClockwise } from "../geometry/vector";

const FOOTPRINT_SAMPLE_COUNT = 16;

export function bodyFootprintPoints(
  body: Pick<Body, "position" | "radiusX" | "radiusY" | "orientationRad">,
): Vec2[] {
  const points: Vec2[] = [];
  for (let index = 0; index < FOOTPRINT_SAMPLE_COUNT; index += 1) {
    const angle = (index / FOOTPRINT_SAMPLE_COUNT) * Math.PI * 2;
    const localPoint = {
      x: Math.cos(angle) * body.radiusX,
      y: Math.sin(angle) * body.radiusY,
    };
    const rotated = rotateClockwise(localPoint, body.orientationRad);
    points.push({
      x: body.position.x + rotated.x,
      y: body.position.y + rotated.y,
    });
  }
  return points;
}

export function bodiesOverlap(first: Body, second: Body): boolean {
  const firstRadius = Math.max(first.radiusX, first.radiusY);
  const secondRadius = Math.max(second.radiusX, second.radiusY);
  return distance(first.position, second.position) < firstRadius + secondRadius;
}

export function canPlaceBody(
  project: ProjectSnapshot,
  body: Body,
  position: Vec2,
): boolean {
  const candidate = { ...body, position };
  if (
    !pointInPolygon(position, project.room.polygon) ||
    bodyFootprintPoints(candidate).some(
      (point) => !pointInPolygon(point, project.room.polygon),
    )
  ) {
    return false;
  }

  return !project.bodies.some(
    (otherBody) =>
      otherBody.id !== body.id &&
      otherBody.enabled &&
      bodiesOverlap(candidate, otherBody),
  );
}
