import type { Vec2 } from "../../domain/shared/types";
import {
  cross,
  GEOMETRY_EPSILON,
  subtract,
} from "./vector";

export interface Segment {
  start: Vec2;
  end: Vec2;
}

export function isPointOnSegment(
  point: Vec2,
  segment: Segment,
  epsilon = GEOMETRY_EPSILON,
): boolean {
  const segmentVector = subtract(segment.end, segment.start);
  const pointVector = subtract(point, segment.start);
  if (Math.abs(cross(segmentVector, pointVector)) > epsilon) {
    return false;
  }

  return (
    point.x >= Math.min(segment.start.x, segment.end.x) - epsilon &&
    point.x <= Math.max(segment.start.x, segment.end.x) + epsilon &&
    point.y >= Math.min(segment.start.y, segment.end.y) - epsilon &&
    point.y <= Math.max(segment.start.y, segment.end.y) + epsilon
  );
}

export function segmentsIntersect(
  first: Segment,
  second: Segment,
  epsilon = GEOMETRY_EPSILON,
): boolean {
  const firstVector = subtract(first.end, first.start);
  const secondStartVector = subtract(second.start, first.start);
  const secondEndVector = subtract(second.end, first.start);
  const firstSide = cross(firstVector, secondStartVector);
  const secondSide = cross(firstVector, secondEndVector);

  const secondVector = subtract(second.end, second.start);
  const firstStartVector = subtract(first.start, second.start);
  const firstEndVector = subtract(first.end, second.start);
  const thirdSide = cross(secondVector, firstStartVector);
  const fourthSide = cross(secondVector, firstEndVector);

  if (
    Math.abs(firstSide) <= epsilon &&
    isPointOnSegment(second.start, first, epsilon)
  ) {
    return true;
  }
  if (
    Math.abs(secondSide) <= epsilon &&
    isPointOnSegment(second.end, first, epsilon)
  ) {
    return true;
  }
  if (
    Math.abs(thirdSide) <= epsilon &&
    isPointOnSegment(first.start, second, epsilon)
  ) {
    return true;
  }
  if (
    Math.abs(fourthSide) <= epsilon &&
    isPointOnSegment(first.end, second, epsilon)
  ) {
    return true;
  }

  return (
    ((firstSide > epsilon && secondSide < -epsilon) ||
      (firstSide < -epsilon && secondSide > epsilon)) &&
    ((thirdSide > epsilon && fourthSide < -epsilon) ||
      (thirdSide < -epsilon && fourthSide > epsilon))
  );
}

export function segmentIntersectionPoint(
  first: Segment,
  second: Segment,
  epsilon = GEOMETRY_EPSILON,
): Vec2 | null {
  const firstVector = subtract(first.end, first.start);
  const secondVector = subtract(second.end, second.start);
  const denominator = cross(firstVector, secondVector);

  if (Math.abs(denominator) <= epsilon) {
    return null;
  }

  const betweenStarts = subtract(second.start, first.start);
  const firstPosition = cross(betweenStarts, secondVector) / denominator;
  const secondPosition = cross(betweenStarts, firstVector) / denominator;

  if (
    firstPosition < -epsilon ||
    firstPosition > 1 + epsilon ||
    secondPosition < -epsilon ||
    secondPosition > 1 + epsilon
  ) {
    return null;
  }

  return {
    x: first.start.x + firstVector.x * firstPosition,
    y: first.start.y + firstVector.y * firstPosition,
  };
}
