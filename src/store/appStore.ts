import { create } from "zustand";
import { sampleProject, type ProjectSnapshot } from "../domain/project/project";
import type { Vec2 } from "../domain/shared/types";
import type { GraphCompileError } from "../audio/compiler/compileGraph";
import type { PerformerGestureEvent } from "../domain/performance/performance";
import { appendPerformerGesture } from "../simulation/history/historyEngine";
import type {
  EditorSelection,
  ProjectCommand,
} from "../editor/commands/projectCommands";

export type AppMode = "edit" | "preview" | "experience" | "developer";
export type AudioStatus =
  | "idle"
  | "starting"
  | "ready"
  | "muted"
  | "error";
export type PresentationMode = "listening" | "analysis";
export type AnalysisLayer =
  | "speakerReach"
  | "speakerToEar"
  | "delay"
  | "wallTransmission"
  | "occlusion"
  | "bodyTrajectories"
  | "historyInfluence";
export type EditorTab = "spatial" | "graph" | "performance" | "history";

export const analysisLayerLabels: Record<AnalysisLayer, string> = {
  speakerReach: "Speaker reach",
  speakerToEar: "Speaker → ear paths",
  delay: "Propagation delay",
  wallTransmission: "Wall transmission",
  occlusion: "Occlusion",
  bodyTrajectories: "Body trajectories",
  historyInfluence: "History influence",
};

interface AppState {
  mode: AppMode;
  audioStatus: AudioStatus;
  emergencyMuted: boolean;
  project: ProjectSnapshot;
  selected: EditorSelection | null;
  monitorBodyId: string | null;
  presentationMode: PresentationMode;
  analysisLayers: Record<AnalysisLayer, boolean>;
  movementTarget: Vec2 | null;
  editorTab: EditorTab;
  graphErrors: GraphCompileError[];
  gestureLog: PerformerGestureEvent[];
  assetData: Record<string, Uint8Array>;
  pastProjects: ProjectSnapshot[];
  futureProjects: ProjectSnapshot[];
  transactionStart: ProjectSnapshot | null;
  setMode: (mode: AppMode) => void;
  setAudioStatus: (status: AudioStatus) => void;
  setEmergencyMuted: (muted: boolean) => void;
  setSelected: (selection: EditorSelection | null) => void;
  setMonitorBodyId: (bodyId: string) => void;
  setPresentationMode: (mode: PresentationMode) => void;
  toggleAnalysisLayer: (layer: AnalysisLayer) => void;
  setMovementTarget: (target: Vec2 | null) => void;
  setEditorTab: (tab: EditorTab) => void;
  setGraphErrors: (errors: GraphCompileError[]) => void;
  recordGesture: (
    event: Omit<PerformerGestureEvent, "id" | "changeRatePerSecond">,
  ) => void;
  setAssetData: (assets: Record<string, Uint8Array>) => void;
  replaceProject: (project: ProjectSnapshot) => void;
  executeProjectCommand: (command: ProjectCommand) => void;
  beginProjectTransaction: () => void;
  applyTransientProjectCommand: (command: ProjectCommand) => void;
  commitProjectTransaction: () => void;
  updateRuntimeProject: (project: ProjectSnapshot) => void;
  undo: () => void;
  redo: () => void;
}

function cloneProject(project: ProjectSnapshot): ProjectSnapshot {
  return structuredClone(project);
}

function withUpdatedTimestamp(project: ProjectSnapshot): ProjectSnapshot {
  return { ...project, updatedAt: new Date().toISOString() };
}

const initialProject = cloneProject(sampleProject);

export const useAppStore = create<AppState>((set, get) => ({
  mode: "edit",
  audioStatus: "idle",
  emergencyMuted: false,
  project: initialProject,
  selected: null,
  monitorBodyId: initialProject.bodies[0]?.id ?? null,
  presentationMode: "analysis",
  analysisLayers: {
    speakerReach: true,
    speakerToEar: true,
    delay: false,
    wallTransmission: true,
    occlusion: true,
    bodyTrajectories: false,
    historyInfluence: false,
  },
  movementTarget: null,
  editorTab: "spatial",
  graphErrors: [],
  gestureLog: [],
  assetData: {},
  pastProjects: [],
  futureProjects: [],
  transactionStart: null,
  setMode: (mode) => set({ mode }),
  setAudioStatus: (audioStatus) => set({ audioStatus }),
  setEmergencyMuted: (emergencyMuted) => set({ emergencyMuted }),
  setSelected: (selected) => set({ selected }),
  setMonitorBodyId: (monitorBodyId) =>
    set({ monitorBodyId, movementTarget: null }),
  setPresentationMode: (presentationMode) => set({ presentationMode }),
  toggleAnalysisLayer: (layer) =>
    set((state) => ({
      analysisLayers: {
        ...state.analysisLayers,
        [layer]: !state.analysisLayers[layer],
      },
    })),
  setMovementTarget: (movementTarget) => set({ movementTarget }),
  setEditorTab: (editorTab) => set({ editorTab }),
  setGraphErrors: (graphErrors) => set({ graphErrors }),
  recordGesture: (event) =>
    set((state) => {
      const previous = [...state.gestureLog]
        .reverse()
        .find(
          (candidate) =>
            candidate.controlId === event.controlId &&
            candidate.performerId === event.performerId,
        );
      const elapsedSeconds =
        previous === undefined
          ? 0
          : Math.max(0.001, (event.timestampMs - previous.timestampMs) / 1_000);
      const changeRatePerSecond =
        previous === undefined
          ? 0
          : (event.value - previous.value) / elapsedSeconds;
      const next: PerformerGestureEvent = {
        ...event,
        id: `gesture-${globalThis.crypto.randomUUID()}`,
        changeRatePerSecond,
      };
      return {
        gestureLog: [...state.gestureLog, next].slice(-5_000),
        project: {
          ...state.project,
          history: appendPerformerGesture(state.project.history, next),
        },
      };
    }),
  setAssetData: (assetData) => set({ assetData }),
  replaceProject: (project) =>
    set({
      project: cloneProject(project),
      selected: null,
      monitorBodyId: project.bodies[0]?.id ?? null,
      pastProjects: [],
      futureProjects: [],
      transactionStart: null,
    }),
  executeProjectCommand: (command) =>
    set((state) => ({
      project: withUpdatedTimestamp(command(state.project)),
      pastProjects: [...state.pastProjects, cloneProject(state.project)],
      futureProjects: [],
    })),
  beginProjectTransaction: () => {
    if (get().transactionStart === null) {
      set({ transactionStart: cloneProject(get().project) });
    }
  },
  applyTransientProjectCommand: (command) =>
    set((state) => ({ project: command(state.project) })),
  commitProjectTransaction: () => {
    const state = get();
    if (state.transactionStart === null) {
      return;
    }
    const changed =
      JSON.stringify(state.transactionStart) !== JSON.stringify(state.project);
    set({
      project: withUpdatedTimestamp(state.project),
      pastProjects: changed
        ? [...state.pastProjects, state.transactionStart]
        : state.pastProjects,
      futureProjects: changed ? [] : state.futureProjects,
      transactionStart: null,
    });
  },
  updateRuntimeProject: (project) => set({ project }),
  undo: () => {
    const state = get();
    const previous = state.pastProjects.at(-1);
    if (previous === undefined) {
      return;
    }
    set({
      project: cloneProject(previous),
      pastProjects: state.pastProjects.slice(0, -1),
      futureProjects: [cloneProject(state.project), ...state.futureProjects],
      transactionStart: null,
    });
  },
  redo: () => {
    const state = get();
    const next = state.futureProjects[0];
    if (next === undefined) {
      return;
    }
    set({
      project: cloneProject(next),
      pastProjects: [...state.pastProjects, cloneProject(state.project)],
      futureProjects: state.futureProjects.slice(1),
      transactionStart: null,
    });
  },
}));
