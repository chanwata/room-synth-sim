import type { Id, Vec2 } from "../shared/types";

export const graphNodeTypes = [
  "Oscillator",
  "Noise",
  "AudioFile",
  "VirtualMicrophone",
  "HistoryAudio",
  "Gain",
  "Mixer",
  "MatrixMixer",
  "Delay",
  "FeedbackDelay",
  "Filter",
  "Saturation",
  "Granular",
  "SpatialRouter",
  "ListenerPosition",
  "PerformerPosition",
  "Distance",
  "DwellHistory",
  "PerformerGestureHistory",
  "Random",
  "LFO",
  "SpeakerOutput",
  "MonitorOutput",
  "Recorder",
] as const;

export type GraphNodeType = (typeof graphNodeTypes)[number];
export type GraphParameterValue = number | string | boolean;

export interface GraphNode {
  id: Id;
  type: GraphNodeType;
  position: Vec2;
  params: Record<string, GraphParameterValue>;
  enabled: boolean;
  bypassed?: boolean;
}

export interface GraphEdge {
  id: Id;
  sourceNodeId: Id;
  sourcePort: string;
  targetNodeId: Id;
  targetPort: string;
}

export interface SynthGraph {
  version: 1;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
