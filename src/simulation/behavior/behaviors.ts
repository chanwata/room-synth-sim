import type { ProjectSnapshot } from "../../domain/project/project";
import type { Id } from "../../domain/shared/types";
import { moveBodyBy, moveBodyToward } from "../movement/movement";

function hashId(id: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

export function stepNonPlayerBehaviors(
  sourceProject: ProjectSnapshot,
  controlledBodyId: Id | null,
  deltaSeconds: number,
  elapsedSeconds: number,
  soundLevel: number,
): ProjectSnapshot {
  let project = sourceProject;

  for (const initialBody of sourceProject.bodies) {
    if (
      !initialBody.enabled ||
      initialBody.id === controlledBodyId ||
      initialBody.behaviorMode === "static"
    ) {
      continue;
    }
    const body =
      project.bodies.find((candidate) => candidate.id === initialBody.id) ??
      initialBody;

    if (body.behaviorMode === "path" && (body.path?.length ?? 0) > 0) {
      const path = body.path;
      if (path === undefined || path.length === 0) {
        continue;
      }
      const targetIndex =
        Math.floor(elapsedSeconds / 3 + hashId(body.id)) % path.length;
      const target = path[targetIndex];
      if (target !== undefined) {
        project = moveBodyToward(
          project,
          body.id,
          target,
          deltaSeconds * 0.8,
        ).project;
      }
      continue;
    }

    const phase =
      elapsedSeconds * (body.behaviorMode === "soundReactive" ? 2 : 0.45) +
      (hashId(body.id) % 1_000);
    const speed =
      body.behaviorMode === "soundReactive"
        ? 0.15 + Math.min(1, soundLevel * 4) * 1.2
        : 0.35;
    project = moveBodyBy(project, body.id, {
      x: Math.cos(phase) * speed * deltaSeconds,
      y: Math.sin(phase * 0.73) * speed * deltaSeconds,
    }).project;
  }

  return project;
}
