import type { Id } from "../shared/types";
import type { ProjectSnapshot } from "./project";

export type ProjectPresetId =
  | "starter"
  | "stereo"
  | "delay"
  | "microphone-feedback"
  | "dual-drone"
  | "noise-cloud"
  | "cross-delay"
  | "room-granulator"
  | "four-corner-chord"
  | "triangle-conversation"
  | "moving-constellation"
  | "two-mic-cascade"
  | "split-spectrum"
  | "metallic-rain"
  | "pulse-orbit"
  | "performer-console";

export type PresetCategory =
  | "basic"
  | "space"
  | "texture"
  | "rhythm"
  | "feedback"
  | "performance";

export interface ProjectPreset {
  id: ProjectPresetId;
  category: PresetCategory;
  title: string;
  summary: string;
  signalFlow: string;
  tags: readonly string[];
  createProject: (projectId?: Id) => ProjectSnapshot;
}
