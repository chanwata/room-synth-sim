import type { GraphNodeType, GraphParameterValue } from "./graph";

export type GraphSignalKind = "audio" | "control";

export interface GraphPortDefinition {
  id: string;
  kind: GraphSignalKind;
  multiple?: boolean;
}

export interface GraphNodeDefinition {
  type: GraphNodeType;
  category: "input" | "processing" | "control" | "output";
  inputs: readonly GraphPortDefinition[];
  outputs: readonly GraphPortDefinition[];
  defaultParams: Readonly<Record<string, GraphParameterValue>>;
  statefulBoundary?: boolean;
}

function definition(
  value: GraphNodeDefinition,
): GraphNodeDefinition {
  return value;
}

const audioInput = { id: "in", kind: "audio" } as const;
const audioOutput = { id: "out", kind: "audio" } as const;
const controlInput = { id: "control", kind: "control" } as const;
const controlOutput = { id: "value", kind: "control" } as const;

export const graphNodeDefinitions: Record<
  GraphNodeType,
  GraphNodeDefinition
> = {
  Oscillator: definition({
    type: "Oscillator",
    category: "input",
    inputs: [controlInput],
    outputs: [audioOutput],
    defaultParams: { frequencyHz: 220, gain: 0.15, waveform: "sine" },
  }),
  Noise: definition({
    type: "Noise",
    category: "input",
    inputs: [],
    outputs: [audioOutput],
    defaultParams: { gain: 0.08, color: "white" },
  }),
  AudioFile: definition({
    type: "AudioFile",
    category: "input",
    inputs: [],
    outputs: [audioOutput],
    defaultParams: { assetId: "", gain: 1, loop: true },
  }),
  VirtualMicrophone: definition({
    type: "VirtualMicrophone",
    category: "input",
    inputs: [],
    outputs: [audioOutput],
    defaultParams: { microphoneId: "microphone-1", gain: 0.4 },
  }),
  HistoryAudio: definition({
    type: "HistoryAudio",
    category: "input",
    inputs: [controlInput],
    outputs: [audioOutput],
    defaultParams: { sessionId: "", gain: 0.5, readPosition: 0 },
  }),
  Gain: definition({
    type: "Gain",
    category: "processing",
    inputs: [audioInput, controlInput],
    outputs: [audioOutput],
    defaultParams: { gain: 0.7 },
  }),
  Mixer: definition({
    type: "Mixer",
    category: "processing",
    inputs: [{ ...audioInput, multiple: true }],
    outputs: [audioOutput],
    defaultParams: { gain: 1 },
  }),
  MatrixMixer: definition({
    type: "MatrixMixer",
    category: "processing",
    inputs: [{ ...audioInput, multiple: true }],
    outputs: [audioOutput],
    defaultParams: { gain: 1 },
  }),
  Delay: definition({
    type: "Delay",
    category: "processing",
    inputs: [audioInput],
    outputs: [audioOutput],
    defaultParams: { delayMs: 120, wet: 1 },
  }),
  FeedbackDelay: definition({
    type: "FeedbackDelay",
    category: "processing",
    inputs: [audioInput],
    outputs: [audioOutput],
    defaultParams: { delayMs: 180, feedback: 0.35, wet: 1 },
    statefulBoundary: true,
  }),
  Filter: definition({
    type: "Filter",
    category: "processing",
    inputs: [audioInput, controlInput],
    outputs: [audioOutput],
    defaultParams: { cutoffHz: 4_000 },
  }),
  Saturation: definition({
    type: "Saturation",
    category: "processing",
    inputs: [audioInput],
    outputs: [audioOutput],
    defaultParams: { drive: 1.5 },
  }),
  Granular: definition({
    type: "Granular",
    category: "processing",
    inputs: [audioInput, controlInput],
    outputs: [audioOutput],
    defaultParams: { grainMs: 80, density: 8, jitter: 0.1 },
  }),
  SpatialRouter: definition({
    type: "SpatialRouter",
    category: "processing",
    inputs: [{ ...audioInput, multiple: true }, controlInput],
    outputs: [audioOutput],
    defaultParams: { spread: 0.5 },
  }),
  ListenerPosition: definition({
    type: "ListenerPosition",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { axis: "x" },
  }),
  PerformerPosition: definition({
    type: "PerformerPosition",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { axis: "x", performerId: "" },
  }),
  Distance: definition({
    type: "Distance",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { sourceId: "", targetId: "", value: 0 },
  }),
  DwellHistory: definition({
    type: "DwellHistory",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { regionId: "", value: 0 },
  }),
  PerformerGestureHistory: definition({
    type: "PerformerGestureHistory",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { controlId: "", value: 0 },
  }),
  Random: definition({
    type: "Random",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { rateHz: 1, min: 0, max: 1 },
  }),
  LFO: definition({
    type: "LFO",
    category: "control",
    inputs: [],
    outputs: [controlOutput],
    defaultParams: { frequencyHz: 0.5, min: 0, max: 1 },
  }),
  SpeakerOutput: definition({
    type: "SpeakerOutput",
    category: "output",
    inputs: [audioInput],
    outputs: [],
    defaultParams: { speakerId: "speaker-1", gain: 1 },
  }),
  MonitorOutput: definition({
    type: "MonitorOutput",
    category: "output",
    inputs: [audioInput],
    outputs: [],
    defaultParams: { gain: 1 },
  }),
  Recorder: definition({
    type: "Recorder",
    category: "output",
    inputs: [audioInput],
    outputs: [],
    defaultParams: { enabled: false },
  }),
};

export function createGraphNode(
  type: GraphNodeType,
  id: string,
  position: { x: number; y: number },
) {
  const definitionForType = graphNodeDefinitions[type];
  return {
    id,
    type,
    position,
    params: { ...definitionForType.defaultParams },
    enabled: true,
  };
}
