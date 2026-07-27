import type { Vec2 } from "../../domain/shared/types";
import {
  polygonBounds,
  polygonIsDegenerate,
  polygonSelfIntersects,
} from "./polygon";
import { distance, GEOMETRY_EPSILON, isFiniteVec2 } from "./vector";

const SMALL_ROOM_SPAN_METERS = 0.1;
const LARGE_ROOM_SPAN_METERS = 1_000;

export type RoomGeometryIssueCode =
  | "TOO_FEW_VERTICES"
  | "NON_FINITE_VERTEX"
  | "DUPLICATE_ADJACENT_VERTEX"
  | "DEGENERATE_POLYGON"
  | "SELF_INTERSECTION"
  | "EXTREME_SMALL_SIZE"
  | "EXTREME_LARGE_SIZE";

export interface RoomGeometryIssue {
  severity: "error" | "warning";
  code: RoomGeometryIssueCode;
  message: string;
}

export function validateRoomPolygon(
  polygon: readonly Vec2[],
): RoomGeometryIssue[] {
  const issues: RoomGeometryIssue[] = [];

  if (polygon.length < 3) {
    issues.push({
      severity: "error",
      code: "TOO_FEW_VERTICES",
      message: "A room polygon needs at least three vertices.",
    });
    return issues;
  }

  if (polygon.some((point) => !isFiniteVec2(point))) {
    issues.push({
      severity: "error",
      code: "NON_FINITE_VERTEX",
      message: "Every room vertex must use finite coordinates.",
    });
    return issues;
  }

  const hasDuplicateAdjacentVertex = polygon.some((point, index) => {
    const nextPoint = polygon[(index + 1) % polygon.length];
    return nextPoint !== undefined && distance(point, nextPoint) <= GEOMETRY_EPSILON;
  });
  if (hasDuplicateAdjacentVertex) {
    issues.push({
      severity: "error",
      code: "DUPLICATE_ADJACENT_VERTEX",
      message: "Adjacent room vertices must be distinct.",
    });
  }

  if (polygonIsDegenerate(polygon)) {
    issues.push({
      severity: "error",
      code: "DEGENERATE_POLYGON",
      message: "The room polygon must enclose a non-zero area.",
    });
  }

  if (polygonSelfIntersects(polygon)) {
    issues.push({
      severity: "error",
      code: "SELF_INTERSECTION",
      message: "The room polygon cannot intersect itself.",
    });
  }

  const bounds = polygonBounds(polygon);
  if (bounds !== null) {
    const largestSpan = Math.max(bounds.width, bounds.height);
    if (largestSpan < SMALL_ROOM_SPAN_METERS) {
      issues.push({
        severity: "warning",
        code: "EXTREME_SMALL_SIZE",
        message: "The room is unusually small; coordinates are measured in meters.",
      });
    }
    if (largestSpan > LARGE_ROOM_SPAN_METERS) {
      issues.push({
        severity: "warning",
        code: "EXTREME_LARGE_SIZE",
        message: "The room is unusually large and may reduce simulation performance.",
      });
    }
  }

  return issues;
}
