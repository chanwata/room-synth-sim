import type { ProjectSnapshot } from "../../domain/project/project";
import type { Id, Vec2 } from "../../domain/shared/types";
import { canPlaceBody } from "../collision/bodyCollision";
import { add, normalize, scale, subtract } from "../geometry/vector";

export interface MovementResult {
  project: ProjectSnapshot;
  moved: boolean;
  collided: boolean;
}

export function moveBodyBy(
  project: ProjectSnapshot,
  bodyId: Id,
  movement: Vec2,
): MovementResult {
  const body = project.bodies.find((candidate) => candidate.id === bodyId);
  if (body === undefined || !body.enabled) {
    return { project, moved: false, collided: false };
  }

  const position = add(body.position, movement);
  if (!canPlaceBody(project, body, position)) {
    return { project, moved: false, collided: true };
  }

  return {
    project: {
      ...project,
      bodies: project.bodies.map((candidate) =>
        candidate.id === bodyId
          ? {
              ...candidate,
              position,
              velocity: movement,
            }
          : candidate,
      ),
    },
    moved: true,
    collided: false,
  };
}

export function moveBodyToward(
  project: ProjectSnapshot,
  bodyId: Id,
  target: Vec2,
  maximumDistance: number,
): MovementResult {
  const body = project.bodies.find((candidate) => candidate.id === bodyId);
  if (body === undefined) {
    return { project, moved: false, collided: false };
  }

  const difference = subtract(target, body.position);
  const direction = normalize(difference);
  if (direction === null) {
    return { project, moved: false, collided: false };
  }

  const distanceToTarget = Math.hypot(difference.x, difference.y);
  return moveBodyBy(
    project,
    bodyId,
    scale(direction, Math.min(maximumDistance, distanceToTarget)),
  );
}

export function orientBodyToward(
  project: ProjectSnapshot,
  bodyId: Id,
  target: Vec2,
): ProjectSnapshot {
  const body = project.bodies.find((candidate) => candidate.id === bodyId);
  if (body === undefined) {
    return project;
  }

  const difference = subtract(target, body.position);
  if (Math.abs(difference.x) + Math.abs(difference.y) === 0) {
    return project;
  }

  const orientationRad = Math.atan2(difference.y, difference.x);
  return {
    ...project,
    bodies: project.bodies.map((candidate) =>
      candidate.id === bodyId
        ? { ...candidate, orientationRad }
        : candidate,
    ),
  };
}
