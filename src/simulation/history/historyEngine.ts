import type { Body, Speaker } from "../../domain/entities/entities";
import type {
  AudioHistoryFrame,
  HistoryLayerName,
  HistoryMixSource,
  HistoryReadTransform,
  HistorySession,
  ProjectHistory,
  SpatialBodyFrame,
} from "../../domain/history/history";
import type { PerformerGestureEvent } from "../../domain/performance/performance";
import { emptyHistoryLayers } from "../../domain/history/history";
import { distance, dot, normalize, subtract } from "../geometry/vector";

function currentSession(history: ProjectHistory): HistorySession | undefined {
  return history.sessions.find(
    (session) => session.id === history.currentSessionId,
  );
}

function elapsedSeconds(
  session: HistorySession,
  timestampEpochMs: number,
): number {
  return (
    (session.branchPointSec ?? 0) +
    Math.max(0, (timestampEpochMs - session.startedAtEpochMs) / 1_000)
  );
}

function nearestSpeaker(body: Body, speakers: readonly Speaker[]) {
  return speakers
    .filter((speaker) => speaker.enabled)
    .map((speaker) => ({
      speaker,
      distance: distance(body.position, speaker.position),
    }))
    .sort((left, right) => left.distance - right.distance)[0]?.speaker;
}

function facingMetrics(
  body: Body,
  speaker: Speaker | undefined,
  previous: SpatialBodyFrame | undefined,
  samplePeriodSeconds: number,
): Pick<
  SpatialBodyFrame,
  | "facingTargetId"
  | "facingDurationSeconds"
  | "facingAttention"
> {
  if (speaker === undefined) {
    return {
      facingDurationSeconds: 0,
      facingAttention: 0,
    };
  }
  const targetDirection = normalize(subtract(speaker.position, body.position));
  if (targetDirection === null) {
    return {
      facingTargetId: speaker.id,
      facingDurationSeconds: previous?.facingDurationSeconds ?? 0,
      facingAttention: 1,
    };
  }
  const forward = {
    x: Math.cos(body.orientationRad),
    y: Math.sin(body.orientationRad),
  };
  const angularMatch = Math.max(0, dot(forward, targetDirection));
  const isAttending = angularMatch >= Math.cos(Math.PI / 6);
  const facingDurationSeconds = isAttending
    ? (previous?.facingTargetId === speaker.id
        ? previous.facingDurationSeconds
        : 0) + samplePeriodSeconds
    : 0;
  return {
    facingTargetId: speaker.id,
    facingDurationSeconds,
    facingAttention:
      angularMatch * Math.min(1, facingDurationSeconds / 2),
  };
}

export function captureHistoryFrame(
  history: ProjectHistory,
  bodies: readonly Body[],
  speakers: readonly Speaker[],
  audioFrame: Omit<AudioHistoryFrame, "timeSec">,
  timestampEpochMs = Date.now(),
  samplePeriodSeconds = 0.1,
): ProjectHistory {
  const activeSession = currentSession(history);
  if (activeSession === undefined || activeSession.endedAtEpochMs !== undefined) {
    return history;
  }
  const timeSec = elapsedSeconds(activeSession, timestampEpochMs);
  const previousSpatialFrame = activeSession.layers.spatial.at(-1);

  const spatialBodies: SpatialBodyFrame[] = bodies.map((body) => {
    const previous = previousSpatialFrame?.bodies.find(
      (frame) => frame.bodyId === body.id,
    );
    const movedDistance =
      previous === undefined ? 0 : distance(previous.position, body.position);
    const dwellSeconds =
      previous !== undefined && movedDistance < 0.01
        ? previous.dwellSeconds + samplePeriodSeconds
        : 0;
    return {
      bodyId: body.id,
      position: { ...body.position },
      orientationRad: body.orientationRad,
      velocity: { ...body.velocity },
      dwellSeconds,
      ...facingMetrics(
        body,
        nearestSpeaker(body, speakers),
        previous,
        samplePeriodSeconds,
      ),
    };
  });

  const updatedSession: HistorySession = {
    ...activeSession,
    layers: {
      audio: [...activeSession.layers.audio, { ...audioFrame, timeSec }],
      spatial: [
        ...activeSession.layers.spatial,
        { timeSec, bodies: spatialBodies },
      ],
      performer: activeSession.layers.performer,
      bodies: [
        ...activeSession.layers.bodies,
        {
          timeSec,
          bodies: bodies.map((body) => ({
            bodyId: body.id,
            position: { ...body.position },
            orientationRad: body.orientationRad,
            behaviorMode: body.behaviorMode,
            soundResponse: 0,
          })),
        },
      ],
    },
  };

  return {
    ...history,
    inspectionTimeSec: timeSec,
    sessions: history.sessions.map((session) =>
      session.id === activeSession.id ? updatedSession : session,
    ),
  };
}

export function appendPerformerGesture(
  history: ProjectHistory,
  event: PerformerGestureEvent,
): ProjectHistory {
  const activeSession = currentSession(history);
  if (activeSession === undefined || activeSession.endedAtEpochMs !== undefined) {
    return history;
  }
  return {
    ...history,
    sessions: history.sessions.map((session) =>
      session.id === activeSession.id
        ? {
            ...session,
            layers: {
              ...session.layers,
              performer: [...session.layers.performer, event],
            },
          }
        : session,
    ),
  };
}

function trimSessionToTime(
  session: HistorySession,
  timeSec: number,
): HistorySession {
  return {
    ...session,
    layers: {
      audio: session.layers.audio.filter((frame) => frame.timeSec <= timeSec),
      spatial: session.layers.spatial.filter(
        (frame) => frame.timeSec <= timeSec,
      ),
      performer: session.layers.performer.filter(
        (event) =>
          (event.timestampMs - session.startedAtEpochMs) / 1_000 <= timeSec,
      ),
      bodies: session.layers.bodies.filter((frame) => frame.timeSec <= timeSec),
    },
  };
}

export function branchHistorySession(
  history: ProjectHistory,
  sourceSessionId: string,
  branchPointSec: number,
  timestampEpochMs = Date.now(),
): ProjectHistory {
  const source = history.sessions.find(
    (session) => session.id === sourceSessionId,
  );
  if (source === undefined) {
    return history;
  }
  const branchId = `session-${globalThis.crypto.randomUUID()}`;
  const trimmed = trimSessionToTime(source, Math.max(0, branchPointSec));
  const branch: HistorySession = {
    ...trimmed,
    id: branchId,
    name: `${source.name} branch`,
    parentSessionId: source.id,
    branchPointSec: Math.max(0, branchPointSec),
    startedAtEpochMs: timestampEpochMs,
    endedAtEpochMs: undefined,
    layers: {
      ...trimmed.layers,
      performer: trimmed.layers.performer.map((event) => ({
        ...event,
        timestampMs:
          timestampEpochMs +
          Math.max(
            0,
            (event.timestampMs - source.startedAtEpochMs),
          ) -
          Math.max(0, branchPointSec) * 1_000,
      })),
    },
  };

  return {
    ...history,
    sessions: [...history.sessions, branch],
    currentSessionId: branch.id,
    inspectionTimeSec: branch.branchPointSec ?? 0,
  };
}

export function duplicateHistorySession(
  history: ProjectHistory,
  sessionId: string,
): ProjectHistory {
  const source = history.sessions.find((session) => session.id === sessionId);
  if (source === undefined) {
    return history;
  }
  const duplicated: HistorySession = {
    ...structuredClone(source),
    id: `session-${globalThis.crypto.randomUUID()}`,
    name: `${source.name} copy`,
    parentSessionId: source.id,
  };
  return { ...history, sessions: [...history.sessions, duplicated] };
}

export function deleteHistorySession(
  history: ProjectHistory,
  sessionId: string,
): ProjectHistory {
  if (history.sessions.length <= 1 || history.currentSessionId === sessionId) {
    return history;
  }
  return {
    ...history,
    sessions: history.sessions.filter((session) => session.id !== sessionId),
    mixSources: history.mixSources.filter(
      (source) => source.sessionId !== sessionId,
    ),
  };
}

export function effectiveHistoryStrength(
  baseStrength: number,
  unusedDurationSeconds: number,
  decayRate: number,
): number {
  return (
    baseStrength *
    Math.exp(-Math.max(0, unusedDurationSeconds) * Math.max(0, decayRate))
  );
}

function seededNoise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43_758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

export function transformHistoryValue(
  value: number,
  transform: HistoryReadTransform,
  seed = 1,
): number {
  const remembered =
    value * (1 - Math.max(0, Math.min(1, transform.partialForgetting)));
  const drift = 1 + transform.gainDrift * seededNoise(seed);
  const spectralBias = 1 + transform.spectralShift * 0.05;
  const spatialBias = 1 + transform.spatialRemap * 0.05;
  return remembered * drift * spectralBias * spatialBias;
}

function latestLayerTime(
  session: HistorySession,
  layer: HistoryLayerName,
): number {
  if (layer === "performer") {
    const event = session.layers.performer.at(-1);
    return event === undefined
      ? 0
      : (session.branchPointSec ?? 0) +
        Math.max(
          -(session.branchPointSec ?? 0),
          (event.timestampMs - session.startedAtEpochMs) / 1_000,
        );
  }
  return session.layers[layer].at(-1)?.timeSec ?? 0;
}

function sourceMatchesFilters(
  source: HistoryMixSource,
  session: HistorySession,
): boolean {
  if (source.timeRange === undefined) {
    return sourceMatchesEntityFilters(source, session);
  }
  const latest = latestLayerTime(session, source.layer);
  return (
    latest >= source.timeRange.startSec &&
    latest <= source.timeRange.endSec &&
    sourceMatchesEntityFilters(source, session)
  );
}

function sourceMatchesEntityFilters(
  source: HistoryMixSource,
  session: HistorySession,
): boolean {
  if (
    source.bodyIds !== undefined &&
    source.bodyIds.length > 0 &&
    (source.layer === "spatial" || source.layer === "bodies")
  ) {
    const frames =
      source.layer === "spatial"
        ? session.layers.spatial
        : session.layers.bodies;
    const latest = frames.at(-1);
    if (
      latest === undefined ||
      !latest.bodies.some((body) => source.bodyIds?.includes(body.bodyId))
    ) {
      return false;
    }
  }
  if (
    source.performerIds !== undefined &&
    source.performerIds.length > 0 &&
    source.layer === "performer" &&
    !session.layers.performer.some((event) =>
      source.performerIds?.includes(event.performerId),
    )
  ) {
    return false;
  }
  return true;
}

export interface HistoryInfluence {
  audio: number;
  spatial: number;
  performer: number;
  bodies: number;
  speakerGainBias: number;
  behaviorBias: number;
}

export function resolveHistoryInfluence(
  history: ProjectHistory,
  currentTimeSec: number,
): HistoryInfluence {
  const layerStrengths: Record<HistoryLayerName, number> = {
    audio: 0,
    spatial: 0,
    performer: 0,
    bodies: 0,
  };

  history.mixSources.forEach((source, index) => {
    const session = history.sessions.find(
      (candidate) => candidate.id === source.sessionId,
    );
    if (session === undefined || !sourceMatchesFilters(source, session)) {
      return;
    }
    const unusedDuration = Math.max(
      0,
      currentTimeSec -
        latestLayerTime(session, source.layer) +
        source.transform.timingJitter * seededNoise(index + 31),
    );
    const decayed = effectiveHistoryStrength(
      source.weight,
      unusedDuration,
      history.decayRate,
    );
    layerStrengths[source.layer] += transformHistoryValue(
      decayed,
      source.transform,
      index + 1,
    );
  });

  return {
    ...layerStrengths,
    speakerGainBias: Math.max(
      -0.8,
      Math.min(1.5, layerStrengths.audio * 0.2 + layerStrengths.spatial * 0.1),
    ),
    behaviorBias: Math.max(
      -1,
      Math.min(1, layerStrengths.performer * 0.2 + layerStrengths.bodies * 0.2),
    ),
  };
}

export function createHistoryMixSource(
  sessionId: string,
  layer: HistoryLayerName,
): HistoryMixSource {
  return {
    id: `mix-${globalThis.crypto.randomUUID()}`,
    sessionId,
    layer,
    weight: 0.5,
    transform: {
      timingJitter: 0,
      spectralShift: 0,
      spatialRemap: 0,
      gainDrift: 0,
      partialForgetting: 0,
    },
  };
}

export function compareHistorySessions(
  left: HistorySession,
  right: HistorySession,
) {
  return {
    audioFrames: left.layers.audio.length - right.layers.audio.length,
    spatialFrames: left.layers.spatial.length - right.layers.spatial.length,
    performerEvents:
      left.layers.performer.length - right.layers.performer.length,
    bodyFrames: left.layers.bodies.length - right.layers.bodies.length,
  };
}

export function resetHistoryLayers(
  session: HistorySession,
): HistorySession {
  return { ...session, layers: emptyHistoryLayers() };
}
