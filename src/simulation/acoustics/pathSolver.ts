import type { Body, Speaker } from "../../domain/entities/entities";
import type { ProjectSnapshot } from "../../domain/project/project";
import type { Id, Vec2 } from "../../domain/shared/types";
import { computeEarPositions } from "../geometry/ears";
import { segmentIntersectsEllipse } from "../geometry/ellipse";
import { segmentsIntersect, type Segment } from "../geometry/segment";
import { distance, dot, normalize, subtract } from "../geometry/vector";
import { directivityGain } from "./directivity";

const SPEED_OF_SOUND_METERS_PER_SECOND = 343;
const MIN_DISTANCE_METERS = 0.25;
const BODY_OCCLUSION_GAIN = 0.35;
const BODY_OCCLUSION_CUTOFF_HZ = 1_800;
const HEAD_SHADOW_GAIN = 0.55;
const HEAD_SHADOW_CUTOFF_HZ = 4_500;

export type EarSide = "left" | "right";

export interface AcousticPath {
  id: string;
  speakerId: Id;
  listenerId: Id;
  ear: EarSide;
  start: Vec2;
  end: Vec2;
  distanceMeters: number;
  delaySeconds: number;
  gain: number;
  lowpassCutoffHz: number;
  crossedWallIds: Id[];
  occludingBodyIds: Id[];
  headShadowed: boolean;
}

function wallEffects(
  project: ProjectSnapshot,
  segment: Segment,
): {
  gain: number;
  lowpassCutoffHz: number;
  crossedWallIds: Id[];
} {
  let gain = 1;
  let lowpassCutoffHz = 20_000;
  const crossedWallIds: Id[] = [];

  for (const wall of project.room.walls) {
    if (
      wall.enabled &&
      segmentsIntersect(segment, { start: wall.start, end: wall.end })
    ) {
      gain *= wall.transmissionGain;
      lowpassCutoffHz = Math.min(lowpassCutoffHz, wall.lowpassCutoffHz);
      crossedWallIds.push(wall.id);
    }
  }

  return { gain, lowpassCutoffHz, crossedWallIds };
}

function bodyEffects(
  bodies: readonly Body[],
  listenerId: Id,
  segment: Segment,
): {
  gain: number;
  lowpassCutoffHz: number;
  occludingBodyIds: Id[];
} {
  let gain = 1;
  let lowpassCutoffHz = 20_000;
  const occludingBodyIds: Id[] = [];

  for (const body of bodies) {
    if (
      body.enabled &&
      body.id !== listenerId &&
      segmentIntersectsEllipse(segment, {
        center: body.position,
        radiusX: body.radiusX,
        radiusY: body.radiusY,
        orientationRad: body.orientationRad,
      })
    ) {
      gain *= BODY_OCCLUSION_GAIN;
      lowpassCutoffHz = Math.min(
        lowpassCutoffHz,
        BODY_OCCLUSION_CUTOFF_HZ,
      );
      occludingBodyIds.push(body.id);
    }
  }

  return { gain, lowpassCutoffHz, occludingBodyIds };
}

function isHeadShadowed(
  speaker: Speaker,
  listener: Body,
  ear: EarSide,
): boolean {
  const sourceDirection = normalize(
    subtract(speaker.position, listener.position),
  );
  if (sourceDirection === null) {
    return false;
  }

  const leftAxis = {
    x: Math.sin(listener.orientationRad),
    y: -Math.cos(listener.orientationRad),
  };
  const sourceSide = dot(sourceDirection, leftAxis);
  return ear === "left" ? sourceSide < -0.05 : sourceSide > 0.05;
}

function solvePath(
  project: ProjectSnapshot,
  speaker: Speaker,
  listener: Body,
  ear: EarSide,
  earPosition: Vec2,
): AcousticPath {
  const segment = { start: speaker.position, end: earPosition };
  const distanceMeters = distance(segment.start, segment.end);
  const angleToEar = Math.atan2(
    earPosition.y - speaker.position.y,
    earPosition.x - speaker.position.x,
  );
  const sourceGain = directivityGain(
    speaker.directivity,
    angleToEar - speaker.orientationRad,
  );
  const walls = wallEffects(project, segment);
  const bodies = bodyEffects(project.bodies, listener.id, segment);
  const headShadowed = isHeadShadowed(speaker, listener, ear);

  const gain =
    (speaker.enabled ? 1 : 0) *
    speaker.maxGain *
    sourceGain *
    walls.gain *
    bodies.gain *
    (headShadowed ? HEAD_SHADOW_GAIN : 1) /
    Math.max(distanceMeters, MIN_DISTANCE_METERS);

  return {
    id: `${speaker.id}:${listener.id}:${ear}`,
    speakerId: speaker.id,
    listenerId: listener.id,
    ear,
    start: segment.start,
    end: segment.end,
    distanceMeters,
    delaySeconds:
      distanceMeters / SPEED_OF_SOUND_METERS_PER_SECOND +
      speaker.delayMs / 1_000,
    gain,
    lowpassCutoffHz: Math.min(
      walls.lowpassCutoffHz,
      bodies.lowpassCutoffHz,
      headShadowed ? HEAD_SHADOW_CUTOFF_HZ : 20_000,
    ),
    crossedWallIds: walls.crossedWallIds,
    occludingBodyIds: bodies.occludingBodyIds,
    headShadowed,
  };
}

export function solveListenerPaths(
  project: ProjectSnapshot,
  listenerId: Id,
): AcousticPath[] {
  const listener = project.bodies.find(
    (body) => body.id === listenerId && body.enabled,
  );
  if (listener === undefined) {
    return [];
  }

  const ears = computeEarPositions(listener);
  return project.speakers.flatMap((speaker) => [
    solvePath(project, speaker, listener, "left", ears.left),
    solvePath(project, speaker, listener, "right", ears.right),
  ]);
}

export interface StereoSpatialState {
  leftGain: number;
  rightGain: number;
  leftDelaySeconds: number;
  rightDelaySeconds: number;
  leftLowpassCutoffHz: number;
  rightLowpassCutoffHz: number;
}

export function aggregateStereoPaths(
  paths: readonly AcousticPath[],
): StereoSpatialState {
  function aggregateEar(ear: EarSide) {
    const earPaths = paths.filter((path) => path.ear === ear);
    const gain = earPaths.reduce((sum, path) => sum + path.gain, 0);
    const weightedDelay =
      gain === 0
        ? 0
        : earPaths.reduce(
            (sum, path) => sum + path.delaySeconds * path.gain,
            0,
          ) / gain;
    const lowpassCutoffHz =
      earPaths.length === 0
        ? 20_000
        : Math.min(...earPaths.map((path) => path.lowpassCutoffHz));
    return { gain, weightedDelay, lowpassCutoffHz };
  }

  const left = aggregateEar("left");
  const right = aggregateEar("right");
  return {
    leftGain: left.gain,
    rightGain: right.gain,
    leftDelaySeconds: left.weightedDelay,
    rightDelaySeconds: right.weightedDelay,
    leftLowpassCutoffHz: left.lowpassCutoffHz,
    rightLowpassCutoffHz: right.lowpassCutoffHz,
  };
}
