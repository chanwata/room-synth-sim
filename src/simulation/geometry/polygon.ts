import type { Vec2 } from "../../domain/shared/types";
import { isPointOnSegment, segmentsIntersect, type Segment } from "./segment";
import { GEOMETRY_EPSILON } from "./vector";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

function polygonEdge(polygon: readonly Vec2[], index: number): Segment | null {
  const start = polygon[index];
  const end = polygon[(index + 1) % polygon.length];
  if (start === undefined || end === undefined) {
    return null;
  }
  return { start, end };
}

export function signedPolygonArea(polygon: readonly Vec2[]): number {
  if (polygon.length < 3) {
    return 0;
  }

  let twiceArea = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const edge = polygonEdge(polygon, index);
    if (edge !== null) {
      twiceArea += edge.start.x * edge.end.y - edge.end.x * edge.start.y;
    }
  }

  return twiceArea / 2;
}

export function polygonArea(polygon: readonly Vec2[]): number {
  return Math.abs(signedPolygonArea(polygon));
}

export function polygonBounds(polygon: readonly Vec2[]): Bounds | null {
  const firstPoint = polygon[0];
  if (firstPoint === undefined) {
    return null;
  }

  let minX = firstPoint.x;
  let minY = firstPoint.y;
  let maxX = firstPoint.x;
  let maxY = firstPoint.y;

  for (const point of polygon.slice(1)) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function pointInPolygon(
  point: Vec2,
  polygon: readonly Vec2[],
): boolean {
  if (polygon.length < 3) {
    return false;
  }

  let inside = false;
  for (let index = 0; index < polygon.length; index += 1) {
    const edge = polygonEdge(polygon, index);
    if (edge === null) {
      continue;
    }

    if (isPointOnSegment(point, edge)) {
      return true;
    }

    const crossesHorizontalRay =
      (edge.start.y > point.y) !== (edge.end.y > point.y);
    if (!crossesHorizontalRay) {
      continue;
    }

    const intersectionX =
      ((edge.end.x - edge.start.x) * (point.y - edge.start.y)) /
        (edge.end.y - edge.start.y) +
      edge.start.x;
    if (point.x < intersectionX) {
      inside = !inside;
    }
  }

  return inside;
}

export function polygonSelfIntersects(polygon: readonly Vec2[]): boolean {
  if (polygon.length < 4) {
    return false;
  }

  for (let firstIndex = 0; firstIndex < polygon.length; firstIndex += 1) {
    const firstEdge = polygonEdge(polygon, firstIndex);
    if (firstEdge === null) {
      continue;
    }

    for (
      let secondIndex = firstIndex + 1;
      secondIndex < polygon.length;
      secondIndex += 1
    ) {
      const edgesAreAdjacent =
        secondIndex === firstIndex + 1 ||
        (firstIndex === 0 && secondIndex === polygon.length - 1);
      if (edgesAreAdjacent) {
        continue;
      }

      const secondEdge = polygonEdge(polygon, secondIndex);
      if (
        secondEdge !== null &&
        segmentsIntersect(firstEdge, secondEdge)
      ) {
        return true;
      }
    }
  }

  return false;
}

export function polygonIsDegenerate(polygon: readonly Vec2[]): boolean {
  return polygonArea(polygon) <= GEOMETRY_EPSILON;
}
