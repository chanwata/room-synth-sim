import type { Vec2 } from "../../domain/shared/types";
import { GEOMETRY_EPSILON, rotateClockwise, subtract } from "./vector";
import type { Segment } from "./segment";

export interface OrientedEllipse {
  center: Vec2;
  radiusX: number;
  radiusY: number;
  orientationRad: number;
}

function hasValidRadii(ellipse: OrientedEllipse): boolean {
  return (
    Number.isFinite(ellipse.radiusX) &&
    Number.isFinite(ellipse.radiusY) &&
    ellipse.radiusX > GEOMETRY_EPSILON &&
    ellipse.radiusY > GEOMETRY_EPSILON
  );
}

function toEllipseLocal(point: Vec2, ellipse: OrientedEllipse): Vec2 {
  return rotateClockwise(
    subtract(point, ellipse.center),
    -ellipse.orientationRad,
  );
}

export function pointInEllipse(
  point: Vec2,
  ellipse: OrientedEllipse,
): boolean {
  if (!hasValidRadii(ellipse)) {
    return false;
  }

  const localPoint = toEllipseLocal(point, ellipse);
  const normalizedDistance =
    (localPoint.x * localPoint.x) / (ellipse.radiusX * ellipse.radiusX) +
    (localPoint.y * localPoint.y) / (ellipse.radiusY * ellipse.radiusY);
  return normalizedDistance <= 1 + GEOMETRY_EPSILON;
}

export function segmentIntersectsEllipse(
  segment: Segment,
  ellipse: OrientedEllipse,
): boolean {
  if (!hasValidRadii(ellipse)) {
    return false;
  }

  if (
    pointInEllipse(segment.start, ellipse) ||
    pointInEllipse(segment.end, ellipse)
  ) {
    return true;
  }

  const start = toEllipseLocal(segment.start, ellipse);
  const end = toEllipseLocal(segment.end, ellipse);
  const delta = subtract(end, start);
  const radiusXSquared = ellipse.radiusX * ellipse.radiusX;
  const radiusYSquared = ellipse.radiusY * ellipse.radiusY;

  const quadraticA =
    (delta.x * delta.x) / radiusXSquared +
    (delta.y * delta.y) / radiusYSquared;
  if (quadraticA <= GEOMETRY_EPSILON) {
    return false;
  }

  const quadraticB =
    (2 * start.x * delta.x) / radiusXSquared +
    (2 * start.y * delta.y) / radiusYSquared;
  const quadraticC =
    (start.x * start.x) / radiusXSquared +
    (start.y * start.y) / radiusYSquared -
    1;
  const discriminant =
    quadraticB * quadraticB - 4 * quadraticA * quadraticC;

  if (discriminant < -GEOMETRY_EPSILON) {
    return false;
  }

  const squareRoot = Math.sqrt(Math.max(0, discriminant));
  const firstPosition = (-quadraticB - squareRoot) / (2 * quadraticA);
  const secondPosition = (-quadraticB + squareRoot) / (2 * quadraticA);

  return (
    (firstPosition >= -GEOMETRY_EPSILON &&
      firstPosition <= 1 + GEOMETRY_EPSILON) ||
    (secondPosition >= -GEOMETRY_EPSILON &&
      secondPosition <= 1 + GEOMETRY_EPSILON)
  );
}
