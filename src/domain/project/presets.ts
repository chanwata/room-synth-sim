import type {
  Body,
  Speaker,
  VirtualMicrophone,
} from "../entities/entities";
import type {
  GraphEdge,
  GraphNode,
  GraphNodeType,
  GraphParameterValue,
  SynthGraph,
} from "../graph/graph";
import { createGraphNode } from "../graph/nodeDefinitions";
import { createInitialProjectHistory } from "../history/history";
import type { Id, Vec2 } from "../shared/types";
import { sampleProject, type ProjectSnapshot } from "./project";

export type ProjectPresetId =
  | "starter"
  | "stereo"
  | "delay"
  | "microphone-feedback";

export interface ProjectPreset {
  id: ProjectPresetId;
  title: string;
  summary: string;
  signalFlow: string;
  tags: readonly string[];
  createProject: (projectId?: Id) => ProjectSnapshot;
}

function graphNode(
  type: GraphNodeType,
  id: Id,
  position: Vec2,
  params: Record<string, GraphParameterValue> = {},
): GraphNode {
  const node = createGraphNode(type, id, position);
  return {
    ...node,
    params: { ...node.params, ...params },
  };
}

function edge(
  id: Id,
  sourceNodeId: Id,
  targetNodeId: Id,
): GraphEdge {
  return {
    id,
    sourceNodeId,
    sourcePort: "out",
    targetNodeId,
    targetPort: "in",
  };
}

function speaker(
  id: Id,
  name: string,
  position: Vec2,
  orientationRad: number,
): Speaker {
  return {
    id,
    name,
    position,
    orientationRad,
    directivity: { type: "cardioid", rearAttenuationDb: -12 },
    maxGain: 0.8,
    delayMs: 0,
    enabled: true,
    graphOutputPortId: `${id}:output`,
  };
}

function microphone(
  id: Id,
  name: string,
  position: Vec2,
): VirtualMicrophone {
  return {
    id,
    name,
    position,
    orientationRad: 0,
    directivity: { type: "omni" },
    sensitivity: 1,
    inputGain: 1,
    enabled: true,
    graphInputPortId: `${id}:input`,
  };
}

function listener(position: Vec2): Body {
  return {
    id: "listener-1",
    name: "リスナー",
    role: "listener",
    position,
    velocity: { x: 0, y: 0 },
    orientationRad: -Math.PI / 2,
    radiusX: 0.22,
    radiusY: 0.16,
    earOffset: 0.09,
    behaviorMode: "static",
    enabled: true,
  };
}

function projectFromPreset(
  name: string,
  speakers: Speaker[],
  virtualMicrophones: VirtualMicrophone[],
  bodies: Body[],
  synthGraph: SynthGraph,
  projectId?: Id,
): ProjectSnapshot {
  const project = structuredClone(sampleProject);
  return {
    ...project,
    id: projectId ?? `preset-${globalThis.crypto.randomUUID()}`,
    name,
    updatedAt: new Date().toISOString(),
    speakers,
    virtualMicrophones,
    bodies,
    synthGraph,
    history: createInitialProjectHistory(),
    assets: [],
  };
}

function createStarterProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-main", "メインスピーカー", { x: 1.5, y: 3 }, 0),
  ];
  const microphones = [
    microphone("microphone-room", "ルームマイク", { x: 6.5, y: 3 }),
  ];
  return projectFromPreset(
    "基本セット",
    speakers,
    microphones,
    [listener({ x: 4, y: 4 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "starter-oscillator", { x: 40, y: 80 }, {
          frequencyHz: 220,
          gain: 0.12,
        }),
        graphNode("Gain", "starter-gain", { x: 280, y: 80 }, {
          gain: 0.7,
        }),
        graphNode(
          "SpeakerOutput",
          "starter-speaker-output",
          { x: 520, y: 80 },
          { speakerId: "speaker-main" },
        ),
        graphNode(
          "VirtualMicrophone",
          "starter-microphone-input",
          { x: 40, y: 250 },
          { microphoneId: "microphone-room", gain: 0.3 },
        ),
      ],
      edges: [
        edge("starter-edge-oscillator-gain", "starter-oscillator", "starter-gain"),
        edge(
          "starter-edge-gain-speaker",
          "starter-gain",
          "starter-speaker-output",
        ),
      ],
    },
    projectId,
  );
}

function createStereoProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-left", "左スピーカー", { x: 1.4, y: 2 }, 0.1),
    speaker("speaker-right", "右スピーカー", { x: 1.4, y: 4 }, -0.1),
  ];
  const microphones = [
    microphone("microphone-center", "中央マイク", { x: 5.8, y: 3 }),
  ];
  return projectFromPreset(
    "ステレオセット",
    speakers,
    microphones,
    [listener({ x: 4.6, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "stereo-oscillator", { x: 40, y: 130 }, {
          frequencyHz: 165,
          gain: 0.1,
          waveform: "saw",
        }),
        graphNode("Filter", "stereo-filter", { x: 250, y: 130 }, {
          cutoffHz: 1_800,
        }),
        graphNode("Gain", "stereo-gain", { x: 450, y: 130 }, {
          gain: 0.55,
        }),
        graphNode(
          "SpeakerOutput",
          "stereo-left-output",
          { x: 680, y: 60 },
          { speakerId: "speaker-left", gain: 0.9 },
        ),
        graphNode(
          "SpeakerOutput",
          "stereo-right-output",
          { x: 680, y: 200 },
          { speakerId: "speaker-right", gain: 0.9 },
        ),
        graphNode(
          "VirtualMicrophone",
          "stereo-microphone-input",
          { x: 40, y: 320 },
          { microphoneId: "microphone-center", gain: 0.25 },
        ),
      ],
      edges: [
        edge("stereo-edge-oscillator-filter", "stereo-oscillator", "stereo-filter"),
        edge("stereo-edge-filter-gain", "stereo-filter", "stereo-gain"),
        edge("stereo-edge-gain-left", "stereo-gain", "stereo-left-output"),
        edge("stereo-edge-gain-right", "stereo-gain", "stereo-right-output"),
      ],
    },
    projectId,
  );
}

function createDelayProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-delay", "ディレイスピーカー", { x: 1.5, y: 3 }, 0),
  ];
  const microphones = [
    microphone("microphone-delay", "残響マイク", { x: 6.2, y: 3.8 }),
  ];
  return projectFromPreset(
    "ディレイセット",
    speakers,
    microphones,
    [listener({ x: 4.4, y: 2.8 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "delay-oscillator", { x: 40, y: 100 }, {
          frequencyHz: 110,
          gain: 0.08,
          waveform: "square",
        }),
        graphNode("FeedbackDelay", "delay-effect", { x: 260, y: 100 }, {
          delayMs: 280,
          feedback: 0.42,
          wet: 0.7,
        }),
        graphNode("Filter", "delay-filter", { x: 480, y: 100 }, {
          cutoffHz: 2_400,
        }),
        graphNode(
          "SpeakerOutput",
          "delay-speaker-output",
          { x: 700, y: 100 },
          { speakerId: "speaker-delay", gain: 0.8 },
        ),
        graphNode(
          "VirtualMicrophone",
          "delay-microphone-input",
          { x: 40, y: 280 },
          { microphoneId: "microphone-delay", gain: 0.25 },
        ),
      ],
      edges: [
        edge("delay-edge-source-effect", "delay-oscillator", "delay-effect"),
        edge("delay-edge-effect-filter", "delay-effect", "delay-filter"),
        edge("delay-edge-filter-output", "delay-filter", "delay-speaker-output"),
      ],
    },
    projectId,
  );
}

function createMicrophoneFeedbackProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker(
      "speaker-feedback",
      "フィードバックスピーカー",
      { x: 1.4, y: 3 },
      0,
    ),
  ];
  const microphones = [
    microphone(
      "microphone-feedback",
      "フィードバックマイク",
      { x: 5.8, y: 3 },
    ),
  ];
  return projectFromPreset(
    "マイク・フィードバックセット",
    speakers,
    microphones,
    [listener({ x: 4, y: 4.2 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "feedback-seed", { x: 40, y: 70 }, {
          frequencyHz: 140,
          gain: 0.025,
        }),
        graphNode(
          "VirtualMicrophone",
          "feedback-microphone-input",
          { x: 40, y: 210 },
          { microphoneId: "microphone-feedback", gain: 0.28 },
        ),
        graphNode("Mixer", "feedback-mixer", { x: 260, y: 140 }, {
          gain: 0.7,
        }),
        graphNode("Filter", "feedback-filter", { x: 470, y: 140 }, {
          cutoffHz: 1_600,
        }),
        graphNode("Gain", "feedback-gain", { x: 670, y: 140 }, {
          gain: 0.45,
        }),
        graphNode(
          "SpeakerOutput",
          "feedback-speaker-output",
          { x: 870, y: 140 },
          { speakerId: "speaker-feedback", gain: 0.65 },
        ),
      ],
      edges: [
        edge("feedback-edge-seed-mixer", "feedback-seed", "feedback-mixer"),
        edge(
          "feedback-edge-microphone-mixer",
          "feedback-microphone-input",
          "feedback-mixer",
        ),
        edge("feedback-edge-mixer-filter", "feedback-mixer", "feedback-filter"),
        edge("feedback-edge-filter-gain", "feedback-filter", "feedback-gain"),
        edge(
          "feedback-edge-gain-output",
          "feedback-gain",
          "feedback-speaker-output",
        ),
      ],
    },
    projectId,
  );
}

export const projectPresets: readonly ProjectPreset[] = [
  {
    id: "starter",
    title: "基本セット",
    summary: "1台のスピーカーで、音源から部屋へ音を出す最小構成です。",
    signalFlow: "オシレーター → 音量 → スピーカー",
    tags: ["最初におすすめ", "1スピーカー"],
    createProject: createStarterProject,
  },
  {
    id: "stereo",
    title: "ステレオ",
    summary: "左右2台のスピーカーへ同じ音を送り、配置の違いを試せます。",
    signalFlow: "音源 → フィルター → 左右のスピーカー",
    tags: ["2スピーカー", "定位"],
    createProject: createStereoProject,
  },
  {
    id: "delay",
    title: "ディレイ",
    summary: "繰り返す音と部屋の響きを組み合わせて試すセットです。",
    signalFlow: "音源 → ディレイ → フィルター → スピーカー",
    tags: ["エフェクト", "残響"],
    createProject: createDelayProject,
  },
  {
    id: "microphone-feedback",
    title: "マイク・フィードバック",
    summary: "部屋で拾った音を仮想マイクからシンセへ戻す構成です。",
    signalFlow: "部屋 → 仮想マイク → 加工 → スピーカー → 部屋",
    tags: ["仮想マイク", "安全な小音量"],
    createProject: createMicrophoneFeedbackProject,
  },
];
