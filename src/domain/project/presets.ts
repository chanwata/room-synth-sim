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
  | "microphone-feedback"
  | "dual-drone"
  | "noise-cloud"
  | "cross-delay"
  | "room-granulator";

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
  return projectFromPreset(
    "基本セット",
    speakers,
    [],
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
  return projectFromPreset(
    "ステレオセット",
    speakers,
    [],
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
  return projectFromPreset(
    "ディレイセット",
    speakers,
    [],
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

function createDualDroneProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-drone", "ドローンスピーカー", { x: 1.4, y: 3 }, 0),
  ];
  return projectFromPreset(
    "デュアル・ドローンセット",
    speakers,
    [],
    [listener({ x: 4.4, y: 3.6 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "drone-low", { x: 40, y: 70 }, {
          frequencyHz: 82.4,
          gain: 0.055,
          waveform: "sine",
        }),
        graphNode("Oscillator", "drone-high", { x: 40, y: 220 }, {
          frequencyHz: 123.5,
          gain: 0.035,
          waveform: "saw",
        }),
        graphNode("Mixer", "drone-mixer", { x: 250, y: 145 }, {
          gain: 0.72,
        }),
        graphNode("Saturation", "drone-saturation", { x: 450, y: 145 }, {
          drive: 1.8,
        }),
        graphNode("Filter", "drone-filter", { x: 650, y: 145 }, {
          cutoffHz: 1_250,
        }),
        graphNode("Gain", "drone-gain", { x: 850, y: 145 }, {
          gain: 0.58,
        }),
        graphNode(
          "SpeakerOutput",
          "drone-speaker-output",
          { x: 1_050, y: 145 },
          { speakerId: "speaker-drone", gain: 0.72 },
        ),
      ],
      edges: [
        edge("drone-edge-low-mixer", "drone-low", "drone-mixer"),
        edge("drone-edge-high-mixer", "drone-high", "drone-mixer"),
        edge(
          "drone-edge-mixer-saturation",
          "drone-mixer",
          "drone-saturation",
        ),
        edge(
          "drone-edge-saturation-filter",
          "drone-saturation",
          "drone-filter",
        ),
        edge("drone-edge-filter-gain", "drone-filter", "drone-gain"),
        edge(
          "drone-edge-gain-output",
          "drone-gain",
          "drone-speaker-output",
        ),
      ],
    },
    projectId,
  );
}

function createNoiseCloudProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-cloud-left", "クラウド左", { x: 1.3, y: 1.8 }, 0.08),
    speaker("speaker-cloud-right", "クラウド右", { x: 1.3, y: 4.2 }, -0.08),
  ];
  return projectFromPreset(
    "ノイズ・クラウドセット",
    speakers,
    [],
    [listener({ x: 4.6, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Noise", "cloud-noise", { x: 40, y: 140 }, {
          gain: 0.052,
          color: "white",
        }),
        graphNode("Filter", "cloud-filter", { x: 240, y: 140 }, {
          cutoffHz: 1_700,
        }),
        graphNode("Granular", "cloud-granular", { x: 440, y: 140 }, {
          grainMs: 130,
          density: 10,
          jitter: 0.38,
        }),
        graphNode("Gain", "cloud-gain", { x: 640, y: 140 }, {
          gain: 0.48,
        }),
        graphNode(
          "SpeakerOutput",
          "cloud-left-output",
          { x: 850, y: 70 },
          { speakerId: "speaker-cloud-left", gain: 0.66 },
        ),
        graphNode(
          "SpeakerOutput",
          "cloud-right-output",
          { x: 850, y: 220 },
          { speakerId: "speaker-cloud-right", gain: 0.66 },
        ),
      ],
      edges: [
        edge("cloud-edge-noise-filter", "cloud-noise", "cloud-filter"),
        edge("cloud-edge-filter-granular", "cloud-filter", "cloud-granular"),
        edge("cloud-edge-granular-gain", "cloud-granular", "cloud-gain"),
        edge("cloud-edge-gain-left", "cloud-gain", "cloud-left-output"),
        edge("cloud-edge-gain-right", "cloud-gain", "cloud-right-output"),
      ],
    },
    projectId,
  );
}

function createCrossDelayProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("speaker-cross-short", "ショート・ディレイ", { x: 1.2, y: 1.6 }, 0.1),
    speaker("speaker-cross-long", "ロング・ディレイ", { x: 1.2, y: 4.4 }, -0.1),
  ];
  return projectFromPreset(
    "クロス・ディレイセット",
    speakers,
    [],
    [listener({ x: 4.7, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "cross-source", { x: 40, y: 145 }, {
          frequencyHz: 196,
          gain: 0.062,
          waveform: "square",
        }),
        graphNode("Filter", "cross-filter", { x: 240, y: 145 }, {
          cutoffHz: 2_200,
        }),
        graphNode("Gain", "cross-gain", { x: 440, y: 145 }, {
          gain: 0.52,
        }),
        graphNode("Delay", "cross-short-delay", { x: 630, y: 60 }, {
          delayMs: 145,
          wet: 0.72,
        }),
        graphNode("FeedbackDelay", "cross-long-delay", { x: 630, y: 230 }, {
          delayMs: 390,
          feedback: 0.3,
          wet: 0.68,
        }),
        graphNode(
          "SpeakerOutput",
          "cross-short-output",
          { x: 850, y: 60 },
          { speakerId: "speaker-cross-short", gain: 0.68 },
        ),
        graphNode(
          "SpeakerOutput",
          "cross-long-output",
          { x: 850, y: 230 },
          { speakerId: "speaker-cross-long", gain: 0.68 },
        ),
      ],
      edges: [
        edge("cross-edge-source-filter", "cross-source", "cross-filter"),
        edge("cross-edge-filter-gain", "cross-filter", "cross-gain"),
        edge("cross-edge-gain-short", "cross-gain", "cross-short-delay"),
        edge("cross-edge-gain-long", "cross-gain", "cross-long-delay"),
        edge(
          "cross-edge-short-output",
          "cross-short-delay",
          "cross-short-output",
        ),
        edge(
          "cross-edge-long-output",
          "cross-long-delay",
          "cross-long-output",
        ),
      ],
    },
    projectId,
  );
}

function createRoomGranulatorProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker(
      "speaker-granulator",
      "グラニュラー・スピーカー",
      { x: 1.3, y: 3 },
      0,
    ),
  ];
  const microphones = [
    microphone(
      "microphone-granulator",
      "グラニュラー・マイク",
      { x: 6.2, y: 3 },
    ),
  ];
  return projectFromPreset(
    "ルーム・グラニュレーターセット",
    speakers,
    microphones,
    [listener({ x: 4.2, y: 4.2 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "granulator-seed", { x: 40, y: 70 }, {
          frequencyHz: 154,
          gain: 0.018,
          waveform: "sine",
        }),
        graphNode(
          "VirtualMicrophone",
          "granulator-microphone-input",
          { x: 40, y: 240 },
          { microphoneId: "microphone-granulator", gain: 0.16 },
        ),
        graphNode("Granular", "granulator-effect", { x: 240, y: 240 }, {
          grainMs: 95,
          density: 9,
          jitter: 0.28,
        }),
        graphNode("Filter", "granulator-filter", { x: 440, y: 240 }, {
          cutoffHz: 1_350,
        }),
        graphNode("Mixer", "granulator-mixer", { x: 640, y: 150 }, {
          gain: 0.55,
        }),
        graphNode(
          "Saturation",
          "granulator-saturation",
          { x: 830, y: 150 },
          { drive: 1.3 },
        ),
        graphNode("Gain", "granulator-gain", { x: 1_020, y: 150 }, {
          gain: 0.42,
        }),
        graphNode(
          "SpeakerOutput",
          "granulator-speaker-output",
          { x: 1_210, y: 150 },
          { speakerId: "speaker-granulator", gain: 0.6 },
        ),
      ],
      edges: [
        edge(
          "granulator-edge-microphone-effect",
          "granulator-microphone-input",
          "granulator-effect",
        ),
        edge(
          "granulator-edge-effect-filter",
          "granulator-effect",
          "granulator-filter",
        ),
        edge(
          "granulator-edge-seed-mixer",
          "granulator-seed",
          "granulator-mixer",
        ),
        edge(
          "granulator-edge-filter-mixer",
          "granulator-filter",
          "granulator-mixer",
        ),
        edge(
          "granulator-edge-mixer-saturation",
          "granulator-mixer",
          "granulator-saturation",
        ),
        edge(
          "granulator-edge-saturation-gain",
          "granulator-saturation",
          "granulator-gain",
        ),
        edge(
          "granulator-edge-gain-output",
          "granulator-gain",
          "granulator-speaker-output",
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
    tags: ["最初におすすめ", "パッチ済み"],
    createProject: createStarterProject,
  },
  {
    id: "stereo",
    title: "ステレオ",
    summary: "左右2台のスピーカーへ同じ音を送り、配置の違いを試せます。",
    signalFlow: "音源 → フィルター → 左右のスピーカー",
    tags: ["2スピーカー", "パッチ済み"],
    createProject: createStereoProject,
  },
  {
    id: "delay",
    title: "ディレイ",
    summary: "繰り返す音と部屋の響きを組み合わせて試すセットです。",
    signalFlow: "音源 → ディレイ → フィルター → スピーカー",
    tags: ["エフェクト", "パッチ済み"],
    createProject: createDelayProject,
  },
  {
    id: "microphone-feedback",
    title: "マイク・フィードバック",
    summary: "部屋で拾った音を仮想マイクからシンセへ戻す構成です。",
    signalFlow: "部屋 → 仮想マイク → 加工 → スピーカー → 部屋",
    tags: ["仮想マイク", "パッチ済み"],
    createProject: createMicrophoneFeedbackProject,
  },
  {
    id: "dual-drone",
    title: "デュアル・ドローン",
    summary: "2つの低い音を混ぜ、歪みとフィルターで厚い持続音を作ります。",
    signalFlow: "2音源 → ミキサー → 歪み → フィルター → スピーカー",
    tags: ["低音", "パッチ済み"],
    createProject: createDualDroneProject,
  },
  {
    id: "noise-cloud",
    title: "ノイズ・クラウド",
    summary: "細かなノイズの粒を左右へ広げ、空間を歩いて質感を探せます。",
    signalFlow: "ノイズ → フィルター → グラニュラー → 左右スピーカー",
    tags: ["グラニュラー", "パッチ済み"],
    createProject: createNoiseCloudProject,
  },
  {
    id: "cross-delay",
    title: "クロス・ディレイ",
    summary: "短い反復と長い反復を別々のスピーカーへ送り分けます。",
    signalFlow: "音源 → 2つのディレイ → 左右スピーカー",
    tags: ["2スピーカー", "パッチ済み"],
    createProject: createCrossDelayProject,
  },
  {
    id: "room-granulator",
    title: "ルーム・グラニュラー",
    summary: "部屋の音を拾い、細かな粒へ変えて安全な音量で戻します。",
    signalFlow: "部屋 → マイク → グラニュラー → 加工 → スピーカー",
    tags: ["仮想マイク", "パッチ済み"],
    createProject: createRoomGranulatorProject,
  },
];
