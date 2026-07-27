import type {
  HistoryLayerName,
  HistoryMixSource,
  HistoryReadTransform,
} from "../../domain/history/history";
import {
  branchHistorySession,
  createHistoryMixSource,
  deleteHistorySession,
  duplicateHistorySession,
} from "../../simulation/history/historyEngine";
import type { ProjectCommand } from "./projectCommands";

export function setHistoryInspectionTime(timeSec: number): ProjectCommand {
  return (project) => ({
    ...project,
    history: {
      ...project.history,
      inspectionTimeSec: Math.max(0, timeSec),
    },
  });
}

export function branchFromHistory(
  sessionId: string,
  timeSec: number,
): ProjectCommand {
  return (project) => ({
    ...project,
    history: branchHistorySession(project.history, sessionId, timeSec),
  });
}

export function duplicateSession(sessionId: string): ProjectCommand {
  return (project) => ({
    ...project,
    history: duplicateHistorySession(project.history, sessionId),
  });
}

export function deleteSession(sessionId: string): ProjectCommand {
  return (project) => ({
    ...project,
    history: deleteHistorySession(project.history, sessionId),
  });
}

export function addHistoryMixSource(
  sessionId: string,
  layer: HistoryLayerName,
): ProjectCommand {
  const source = createHistoryMixSource(sessionId, layer);
  return (project) => ({
    ...project,
    history: {
      ...project.history,
      mixSources: [...project.history.mixSources, source],
    },
  });
}

export function updateHistoryMixSource(
  sourceId: string,
  update: Partial<
    Pick<
      HistoryMixSource,
      "weight" | "timeRange" | "bodyIds" | "performerIds"
    >
  > & { transform?: Partial<HistoryReadTransform> },
): ProjectCommand {
  return (project) => ({
    ...project,
    history: {
      ...project.history,
      mixSources: project.history.mixSources.map((source) =>
        source.id === sourceId
          ? {
              ...source,
              ...update,
              transform: {
                ...source.transform,
                ...update.transform,
              },
            }
          : source,
      ),
    },
  });
}

export function removeHistoryMixSource(sourceId: string): ProjectCommand {
  return (project) => ({
    ...project,
    history: {
      ...project.history,
      mixSources: project.history.mixSources.filter(
        (source) => source.id !== sourceId,
      ),
    },
  });
}
