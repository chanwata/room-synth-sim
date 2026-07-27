import type { PerformerGestureEvent } from "../performance/performance";
import type { Id, Vec2 } from "../shared/types";

export type HistoryLayerName = "audio" | "spatial" | "performer" | "bodies";

export interface AudioHistoryFrame {
  timeSec: number;
  peak: number;
  rms: number;
  source: "monitor";
}

export interface SpatialBodyFrame {
  bodyId: Id;
  position: Vec2;
  orientationRad: number;
  velocity: Vec2;
  dwellSeconds: number;
  facingTargetId?: Id;
  facingDurationSeconds: number;
  facingAttention: number;
}

export interface SpatialHistoryFrame {
  timeSec: number;
  bodies: SpatialBodyFrame[];
}

export interface BodyMemoryFrame {
  bodyId: Id;
  position: Vec2;
  orientationRad: number;
  behaviorMode: "static" | "path" | "random" | "soundReactive";
  soundResponse: number;
}

export interface BodyHistoryFrame {
  timeSec: number;
  bodies: BodyMemoryFrame[];
}

export interface HistoryLayers {
  audio: AudioHistoryFrame[];
  spatial: SpatialHistoryFrame[];
  performer: PerformerGestureEvent[];
  bodies: BodyHistoryFrame[];
}

export interface HistorySession {
  id: Id;
  name: string;
  parentSessionId?: Id;
  branchPointSec?: number;
  startedAtEpochMs: number;
  endedAtEpochMs?: number;
  layers: HistoryLayers;
}

export interface HistoryReadTransform {
  timingJitter: number;
  spectralShift: number;
  spatialRemap: number;
  gainDrift: number;
  partialForgetting: number;
}

export interface HistoryMixSource {
  id: Id;
  sessionId: Id;
  layer: HistoryLayerName;
  weight: number;
  timeRange?: { startSec: number; endSec: number };
  bodyIds?: Id[];
  performerIds?: Id[];
  transform: HistoryReadTransform;
}

export interface ProjectHistory {
  version: 1;
  sessions: HistorySession[];
  currentSessionId: Id;
  mixSources: HistoryMixSource[];
  inspectionTimeSec: number;
  decayRate: number;
}

export function emptyHistoryLayers(): HistoryLayers {
  return {
    audio: [],
    spatial: [],
    performer: [],
    bodies: [],
  };
}

export function createInitialProjectHistory(
  startedAtEpochMs = Date.now(),
): ProjectHistory {
  const sessionId = `session-${globalThis.crypto.randomUUID()}`;
  return {
    version: 1,
    sessions: [
      {
        id: sessionId,
        name: "Live session",
        startedAtEpochMs,
        layers: emptyHistoryLayers(),
      },
    ],
    currentSessionId: sessionId,
    mixSources: [],
    inspectionTimeSec: 0,
    decayRate: 0.08,
  };
}
