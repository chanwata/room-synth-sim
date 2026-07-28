import type { Body } from "../entities/entities";
import type { PerformanceLayout } from "../performance/performance";
import type { Id, Vec2 } from "../shared/types";
import {
  body,
  edge,
  graphNode,
  listener,
  microphone,
  performer,
  projectFromPreset,
  speaker,
} from "./presetFactory";
import type { ProjectSnapshot } from "./project";
import type { ProjectPreset } from "./presetTypes";

const fourCornerRoom: readonly Vec2[] = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 7 },
  { x: 0, y: 7 },
];

const triangleRoom: readonly Vec2[] = [
  { x: 0.5, y: 0.5 },
  { x: 9.5, y: 0.5 },
  { x: 5, y: 7.5 },
];

const constellationRoom: readonly Vec2[] = [
  { x: 1, y: 0 },
  { x: 8, y: 0 },
  { x: 10, y: 3.5 },
  { x: 8, y: 7 },
  { x: 1, y: 7 },
  { x: 0, y: 3.5 },
];

function createFourCornerChordProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("corner-nw", "北西 C", { x: 1, y: 1 }, 0.62),
    speaker("corner-ne", "北東 E", { x: 9, y: 1 }, 2.52),
    speaker("corner-se", "南東 G", { x: 9, y: 6 }, -2.52),
    speaker("corner-sw", "南西 B♭", { x: 1, y: 6 }, -0.62),
  ];

  return projectFromPreset(
    "四隅の和音",
    speakers,
    [],
    [listener({ x: 5, y: 3.5 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "corner-c", { x: 40, y: 40 }, {
          frequencyHz: 130.81,
          gain: 0.045,
          waveform: "sine",
        }),
        graphNode("Gain", "corner-c-gain", { x: 240, y: 40 }, {
          gain: 0.5,
        }),
        graphNode(
          "SpeakerOutput",
          "corner-c-output",
          { x: 450, y: 40 },
          { speakerId: "corner-nw", gain: 0.62 },
        ),
        graphNode("Oscillator", "corner-e", { x: 40, y: 150 }, {
          frequencyHz: 164.81,
          gain: 0.04,
          waveform: "sine",
        }),
        graphNode("Gain", "corner-e-gain", { x: 240, y: 150 }, {
          gain: 0.5,
        }),
        graphNode(
          "SpeakerOutput",
          "corner-e-output",
          { x: 450, y: 150 },
          { speakerId: "corner-ne", gain: 0.62 },
        ),
        graphNode("Oscillator", "corner-g", { x: 40, y: 260 }, {
          frequencyHz: 196,
          gain: 0.038,
          waveform: "sine",
        }),
        graphNode("Gain", "corner-g-gain", { x: 240, y: 260 }, {
          gain: 0.5,
        }),
        graphNode(
          "SpeakerOutput",
          "corner-g-output",
          { x: 450, y: 260 },
          { speakerId: "corner-se", gain: 0.62 },
        ),
        graphNode("Oscillator", "corner-b-flat", { x: 40, y: 370 }, {
          frequencyHz: 233.08,
          gain: 0.032,
          waveform: "saw",
        }),
        graphNode("Gain", "corner-b-flat-gain", { x: 240, y: 370 }, {
          gain: 0.42,
        }),
        graphNode(
          "SpeakerOutput",
          "corner-b-flat-output",
          { x: 450, y: 370 },
          { speakerId: "corner-sw", gain: 0.56 },
        ),
      ],
      edges: [
        edge("corner-c-to-gain", "corner-c", "corner-c-gain"),
        edge("corner-c-to-output", "corner-c-gain", "corner-c-output"),
        edge("corner-e-to-gain", "corner-e", "corner-e-gain"),
        edge("corner-e-to-output", "corner-e-gain", "corner-e-output"),
        edge("corner-g-to-gain", "corner-g", "corner-g-gain"),
        edge("corner-g-to-output", "corner-g-gain", "corner-g-output"),
        edge(
          "corner-b-flat-to-gain",
          "corner-b-flat",
          "corner-b-flat-gain",
        ),
        edge(
          "corner-b-flat-to-output",
          "corner-b-flat-gain",
          "corner-b-flat-output",
        ),
      ],
    },
    projectId,
    {
      roomName: "四隅のホール",
      roomPolygon: fourCornerRoom,
      wallMaterialId: "material-wood",
    },
  );
}

function createTriangleConversationProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("triangle-a", "低音の頂点", { x: 1.5, y: 1.2 }, 0.58),
    speaker("triangle-b", "反復の頂点", { x: 8.5, y: 1.2 }, 2.56),
    speaker("triangle-c", "粒子の頂点", { x: 5, y: 6.5 }, -Math.PI / 2),
  ];

  return projectFromPreset(
    "三角形の対話",
    speakers,
    [],
    [listener({ x: 5, y: 3.1 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "triangle-low", { x: 40, y: 50 }, {
          frequencyHz: 98,
          gain: 0.055,
          waveform: "sine",
        }),
        graphNode("Filter", "triangle-low-filter", { x: 250, y: 50 }, {
          cutoffHz: 620,
        }),
        graphNode(
          "SpeakerOutput",
          "triangle-low-output",
          { x: 470, y: 50 },
          { speakerId: "triangle-a", gain: 0.65 },
        ),
        graphNode("Oscillator", "triangle-pulse", { x: 40, y: 180 }, {
          frequencyHz: 146.83,
          gain: 0.035,
          waveform: "square",
        }),
        graphNode("FeedbackDelay", "triangle-pulse-delay", { x: 250, y: 180 }, {
          delayMs: 275,
          feedback: 0.36,
          wet: 0.72,
        }),
        graphNode(
          "SpeakerOutput",
          "triangle-pulse-output",
          { x: 470, y: 180 },
          { speakerId: "triangle-b", gain: 0.58 },
        ),
        graphNode("Noise", "triangle-air", { x: 40, y: 310 }, {
          gain: 0.025,
          color: "white",
        }),
        graphNode("Granular", "triangle-air-granular", { x: 250, y: 310 }, {
          grainMs: 170,
          density: 6,
          jitter: 0.52,
        }),
        graphNode(
          "SpeakerOutput",
          "triangle-air-output",
          { x: 470, y: 310 },
          { speakerId: "triangle-c", gain: 0.5 },
        ),
      ],
      edges: [
        edge("triangle-low-filter-edge", "triangle-low", "triangle-low-filter"),
        edge(
          "triangle-low-output-edge",
          "triangle-low-filter",
          "triangle-low-output",
        ),
        edge(
          "triangle-pulse-delay-edge",
          "triangle-pulse",
          "triangle-pulse-delay",
        ),
        edge(
          "triangle-pulse-output-edge",
          "triangle-pulse-delay",
          "triangle-pulse-output",
        ),
        edge(
          "triangle-air-granular-edge",
          "triangle-air",
          "triangle-air-granular",
        ),
        edge(
          "triangle-air-output-edge",
          "triangle-air-granular",
          "triangle-air-output",
        ),
      ],
    },
    projectId,
    {
      roomName: "三角形の部屋",
      roomPolygon: triangleRoom,
      wallMaterialId: "material-glass",
    },
  );
}

function movingBodies(): Body[] {
  return [
    listener({ x: 5, y: 3.5 }),
    body(
      "constellation-path",
      "軌道を歩く人",
      "listener",
      { x: 2.2, y: 2 },
      {
        behaviorMode: "path",
        path: [
          { x: 2.2, y: 2 },
          { x: 7.8, y: 2 },
          { x: 7, y: 5.2 },
          { x: 3, y: 5.2 },
        ],
      },
    ),
    body(
      "constellation-random",
      "漂う人",
      "listener",
      { x: 7.2, y: 4.7 },
      { behaviorMode: "random" },
    ),
    body(
      "constellation-reactive",
      "音に反応する人",
      "performer",
      { x: 3.2, y: 4.6 },
      { behaviorMode: "soundReactive" },
    ),
  ];
}

function createMovingConstellationProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("constellation-west", "西の星", { x: 1.2, y: 3.5 }, 0),
    speaker("constellation-east", "東の星", { x: 8.8, y: 3.5 }, Math.PI),
    speaker(
      "constellation-north",
      "北の星",
      { x: 5, y: 1 },
      Math.PI / 2,
    ),
  ];

  return projectFromPreset(
    "動く人の星座",
    speakers,
    [],
    movingBodies(),
    {
      version: 1,
      nodes: [
        graphNode("Noise", "constellation-noise", { x: 40, y: 130 }, {
          gain: 0.038,
          color: "white",
        }),
        graphNode("Granular", "constellation-granular", { x: 250, y: 130 }, {
          grainMs: 210,
          density: 5,
          jitter: 0.68,
        }),
        graphNode("SpatialRouter", "constellation-router", { x: 460, y: 130 }, {
          spread: 0.86,
        }),
        graphNode(
          "SpeakerOutput",
          "constellation-west-output",
          { x: 690, y: 40 },
          { speakerId: "constellation-west", gain: 0.52 },
        ),
        graphNode(
          "SpeakerOutput",
          "constellation-east-output",
          { x: 690, y: 140 },
          { speakerId: "constellation-east", gain: 0.52 },
        ),
        graphNode(
          "SpeakerOutput",
          "constellation-north-output",
          { x: 690, y: 240 },
          { speakerId: "constellation-north", gain: 0.46 },
        ),
      ],
      edges: [
        edge(
          "constellation-noise-granular",
          "constellation-noise",
          "constellation-granular",
        ),
        edge(
          "constellation-granular-router",
          "constellation-granular",
          "constellation-router",
        ),
        edge(
          "constellation-router-west",
          "constellation-router",
          "constellation-west-output",
        ),
        edge(
          "constellation-router-east",
          "constellation-router",
          "constellation-east-output",
        ),
        edge(
          "constellation-router-north",
          "constellation-router",
          "constellation-north-output",
        ),
      ],
    },
    projectId,
    {
      roomName: "星座の部屋",
      roomPolygon: constellationRoom,
      wallMaterialId: "material-curtain",
    },
  );
}

function createTwoMicCascadeProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("cascade-left", "カスケード左", { x: 1.2, y: 1.8 }, 0.12),
    speaker("cascade-right", "カスケード右", { x: 1.2, y: 4.5 }, -0.12),
  ];
  const microphones = [
    microphone("cascade-mic-filter", "フィルターへ返すマイク", { x: 6.7, y: 2 }),
    microphone(
      "cascade-mic-grain",
      "粒子へ返すマイク",
      { x: 6.7, y: 4.2 },
      Math.PI,
    ),
  ];

  return projectFromPreset(
    "2マイク・カスケード",
    speakers,
    microphones,
    [listener({ x: 4.2, y: 3.1 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "cascade-seed", { x: 30, y: 40 }, {
          frequencyHz: 116.54,
          gain: 0.018,
          waveform: "sine",
        }),
        graphNode(
          "VirtualMicrophone",
          "cascade-filter-mic-input",
          { x: 30, y: 160 },
          { microphoneId: "cascade-mic-filter", gain: 0.14 },
        ),
        graphNode("Filter", "cascade-filter", { x: 240, y: 160 }, {
          cutoffHz: 1_100,
        }),
        graphNode(
          "VirtualMicrophone",
          "cascade-grain-mic-input",
          { x: 30, y: 300 },
          { microphoneId: "cascade-mic-grain", gain: 0.11 },
        ),
        graphNode("Granular", "cascade-granular", { x: 240, y: 300 }, {
          grainMs: 120,
          density: 7,
          jitter: 0.42,
        }),
        graphNode("MatrixMixer", "cascade-mixer", { x: 460, y: 170 }, {
          gain: 0.5,
        }),
        graphNode("FeedbackDelay", "cascade-delay", { x: 660, y: 170 }, {
          delayMs: 330,
          feedback: 0.24,
          wet: 0.58,
        }),
        graphNode("Gain", "cascade-gain", { x: 860, y: 170 }, {
          gain: 0.38,
        }),
        graphNode(
          "SpeakerOutput",
          "cascade-left-output",
          { x: 1_060, y: 100 },
          { speakerId: "cascade-left", gain: 0.55 },
        ),
        graphNode(
          "SpeakerOutput",
          "cascade-right-output",
          { x: 1_060, y: 240 },
          { speakerId: "cascade-right", gain: 0.55 },
        ),
      ],
      edges: [
        edge("cascade-seed-mixer", "cascade-seed", "cascade-mixer"),
        edge(
          "cascade-filter-mic-filter",
          "cascade-filter-mic-input",
          "cascade-filter",
        ),
        edge("cascade-filter-mixer", "cascade-filter", "cascade-mixer"),
        edge(
          "cascade-grain-mic-granular",
          "cascade-grain-mic-input",
          "cascade-granular",
        ),
        edge("cascade-granular-mixer", "cascade-granular", "cascade-mixer"),
        edge("cascade-mixer-delay", "cascade-mixer", "cascade-delay"),
        edge("cascade-delay-gain", "cascade-delay", "cascade-gain"),
        edge("cascade-gain-left", "cascade-gain", "cascade-left-output"),
        edge("cascade-gain-right", "cascade-gain", "cascade-right-output"),
      ],
    },
    projectId,
    { roomName: "二重マイク室", wallMaterialId: "material-curtain" },
  );
}

function createSplitSpectrumProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("spectrum-dark", "暗い帯域", { x: 1.2, y: 1.7 }, 0.1),
    speaker("spectrum-bright", "明るい帯域", { x: 1.2, y: 4.4 }, -0.1),
  ];

  return projectFromPreset(
    "スプリット・スペクトラム",
    speakers,
    [],
    [listener({ x: 4.8, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "spectrum-source", { x: 40, y: 150 }, {
          frequencyHz: 174.61,
          gain: 0.052,
          waveform: "saw",
        }),
        graphNode("Saturation", "spectrum-saturation", { x: 240, y: 150 }, {
          drive: 1.65,
        }),
        graphNode("Filter", "spectrum-dark-filter", { x: 450, y: 70 }, {
          cutoffHz: 680,
        }),
        graphNode("Gain", "spectrum-dark-gain", { x: 650, y: 70 }, {
          gain: 0.56,
        }),
        graphNode(
          "SpeakerOutput",
          "spectrum-dark-output",
          { x: 860, y: 70 },
          { speakerId: "spectrum-dark", gain: 0.62 },
        ),
        graphNode("FeedbackDelay", "spectrum-bright-delay", { x: 450, y: 230 }, {
          delayMs: 92,
          feedback: 0.18,
          wet: 0.5,
        }),
        graphNode("Gain", "spectrum-bright-gain", { x: 650, y: 230 }, {
          gain: 0.42,
        }),
        graphNode(
          "SpeakerOutput",
          "spectrum-bright-output",
          { x: 860, y: 230 },
          { speakerId: "spectrum-bright", gain: 0.58 },
        ),
      ],
      edges: [
        edge(
          "spectrum-source-saturation",
          "spectrum-source",
          "spectrum-saturation",
        ),
        edge(
          "spectrum-saturation-dark",
          "spectrum-saturation",
          "spectrum-dark-filter",
        ),
        edge(
          "spectrum-dark-filter-gain",
          "spectrum-dark-filter",
          "spectrum-dark-gain",
        ),
        edge(
          "spectrum-dark-gain-output",
          "spectrum-dark-gain",
          "spectrum-dark-output",
        ),
        edge(
          "spectrum-saturation-bright",
          "spectrum-saturation",
          "spectrum-bright-delay",
        ),
        edge(
          "spectrum-bright-delay-gain",
          "spectrum-bright-delay",
          "spectrum-bright-gain",
        ),
        edge(
          "spectrum-bright-gain-output",
          "spectrum-bright-gain",
          "spectrum-bright-output",
        ),
      ],
    },
    projectId,
  );
}

function createMetallicRainProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("rain-61", "雨粒 61ms", { x: 1.3, y: 1.3 }, 0.18),
    speaker("rain-113", "雨粒 113ms", { x: 1.1, y: 3 }, 0),
    speaker("rain-173", "雨粒 173ms", { x: 1.3, y: 4.7 }, -0.18),
  ];

  return projectFromPreset(
    "メタリック・レイン",
    speakers,
    [],
    [listener({ x: 5, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Noise", "rain-noise", { x: 40, y: 150 }, {
          gain: 0.026,
          color: "white",
        }),
        graphNode("Filter", "rain-filter", { x: 230, y: 150 }, {
          cutoffHz: 5_600,
        }),
        graphNode("Saturation", "rain-metal", { x: 420, y: 150 }, {
          drive: 2.7,
        }),
        graphNode("Delay", "rain-delay-61", { x: 620, y: 40 }, {
          delayMs: 61,
          wet: 0.82,
        }),
        graphNode("Delay", "rain-delay-113", { x: 620, y: 150 }, {
          delayMs: 113,
          wet: 0.78,
        }),
        graphNode("Delay", "rain-delay-173", { x: 620, y: 260 }, {
          delayMs: 173,
          wet: 0.74,
        }),
        graphNode(
          "SpeakerOutput",
          "rain-output-61",
          { x: 830, y: 40 },
          { speakerId: "rain-61", gain: 0.44 },
        ),
        graphNode(
          "SpeakerOutput",
          "rain-output-113",
          { x: 830, y: 150 },
          { speakerId: "rain-113", gain: 0.44 },
        ),
        graphNode(
          "SpeakerOutput",
          "rain-output-173",
          { x: 830, y: 260 },
          { speakerId: "rain-173", gain: 0.44 },
        ),
      ],
      edges: [
        edge("rain-noise-filter", "rain-noise", "rain-filter"),
        edge("rain-filter-metal", "rain-filter", "rain-metal"),
        edge("rain-metal-delay-61", "rain-metal", "rain-delay-61"),
        edge("rain-metal-delay-113", "rain-metal", "rain-delay-113"),
        edge("rain-metal-delay-173", "rain-metal", "rain-delay-173"),
        edge("rain-delay-output-61", "rain-delay-61", "rain-output-61"),
        edge("rain-delay-output-113", "rain-delay-113", "rain-output-113"),
        edge("rain-delay-output-173", "rain-delay-173", "rain-output-173"),
      ],
    },
    projectId,
    { roomName: "金属の雨室", wallMaterialId: "material-glass" },
  );
}

function createPulseOrbitProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("orbit-north", "北のパルス", { x: 4, y: 0.8 }, Math.PI / 2),
    speaker("orbit-east", "東のパルス", { x: 7.2, y: 3 }, Math.PI),
    speaker("orbit-south", "南のパルス", { x: 4, y: 5.2 }, -Math.PI / 2),
    speaker("orbit-west", "西のパルス", { x: 0.8, y: 3 }, 0),
  ];

  return projectFromPreset(
    "パルス・オービット",
    speakers,
    [],
    [listener({ x: 4, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "orbit-pulse-a", { x: 30, y: 80 }, {
          frequencyHz: 73.42,
          gain: 0.032,
          waveform: "square",
        }),
        graphNode("Oscillator", "orbit-pulse-b", { x: 30, y: 220 }, {
          frequencyHz: 110,
          gain: 0.023,
          waveform: "square",
        }),
        graphNode("Mixer", "orbit-mixer", { x: 230, y: 150 }, {
          gain: 0.64,
        }),
        graphNode("Filter", "orbit-filter", { x: 420, y: 150 }, {
          cutoffHz: 1_450,
        }),
        graphNode("Delay", "orbit-delay-north", { x: 610, y: 30 }, {
          delayMs: 80,
          wet: 0.76,
        }),
        graphNode("Delay", "orbit-delay-east", { x: 610, y: 110 }, {
          delayMs: 170,
          wet: 0.76,
        }),
        graphNode("Delay", "orbit-delay-south", { x: 610, y: 190 }, {
          delayMs: 260,
          wet: 0.76,
        }),
        graphNode("Delay", "orbit-delay-west", { x: 610, y: 270 }, {
          delayMs: 350,
          wet: 0.76,
        }),
        graphNode(
          "SpeakerOutput",
          "orbit-north-output",
          { x: 820, y: 30 },
          { speakerId: "orbit-north", gain: 0.52 },
        ),
        graphNode(
          "SpeakerOutput",
          "orbit-east-output",
          { x: 820, y: 110 },
          { speakerId: "orbit-east", gain: 0.52 },
        ),
        graphNode(
          "SpeakerOutput",
          "orbit-south-output",
          { x: 820, y: 190 },
          { speakerId: "orbit-south", gain: 0.52 },
        ),
        graphNode(
          "SpeakerOutput",
          "orbit-west-output",
          { x: 820, y: 270 },
          { speakerId: "orbit-west", gain: 0.52 },
        ),
      ],
      edges: [
        edge("orbit-a-mixer", "orbit-pulse-a", "orbit-mixer"),
        edge("orbit-b-mixer", "orbit-pulse-b", "orbit-mixer"),
        edge("orbit-mixer-filter", "orbit-mixer", "orbit-filter"),
        edge("orbit-filter-north", "orbit-filter", "orbit-delay-north"),
        edge("orbit-filter-east", "orbit-filter", "orbit-delay-east"),
        edge("orbit-filter-south", "orbit-filter", "orbit-delay-south"),
        edge("orbit-filter-west", "orbit-filter", "orbit-delay-west"),
        edge(
          "orbit-delay-north-output",
          "orbit-delay-north",
          "orbit-north-output",
        ),
        edge(
          "orbit-delay-east-output",
          "orbit-delay-east",
          "orbit-east-output",
        ),
        edge(
          "orbit-delay-south-output",
          "orbit-delay-south",
          "orbit-south-output",
        ),
        edge(
          "orbit-delay-west-output",
          "orbit-delay-west",
          "orbit-west-output",
        ),
      ],
    },
    projectId,
  );
}

const consolePerformanceLayout: PerformanceLayout = {
  version: 1,
  controls: [
    {
      id: "console-pitch-control",
      type: "knob",
      label: "音の高さ",
      value: 0.34,
      mapping: {
        nodeId: "console-oscillator",
        parameter: "frequencyHz",
        minimum: 70,
        maximum: 880,
        curve: "exponential",
        smoothingMs: 80,
      },
    },
    {
      id: "console-brightness-control",
      type: "fader",
      label: "明るさ",
      value: 0.48,
      mapping: {
        nodeId: "console-filter",
        parameter: "cutoffHz",
        minimum: 180,
        maximum: 6_000,
        curve: "exponential",
        smoothingMs: 90,
      },
    },
    {
      id: "console-echo-control",
      type: "fader",
      label: "反復",
      value: 0.36,
      mapping: {
        nodeId: "console-delay",
        parameter: "feedback",
        minimum: 0,
        maximum: 0.72,
        curve: "linear",
        smoothingMs: 70,
      },
    },
    {
      id: "console-volume-control",
      type: "fader",
      label: "音量",
      value: 0.54,
      mapping: {
        nodeId: "console-gain",
        parameter: "gain",
        minimum: 0,
        maximum: 0.65,
        curve: "linear",
        smoothingMs: 45,
      },
    },
    {
      id: "console-space-control",
      type: "xy",
      label: "空間の表情",
      value: 0.42,
      secondaryValue: 0.35,
      mapping: {
        nodeId: "console-delay",
        parameter: "delayMs",
        minimum: 45,
        maximum: 560,
        curve: "linear",
        smoothingMs: 90,
      },
      secondaryMapping: {
        nodeId: "console-saturation",
        parameter: "drive",
        minimum: 0.8,
        maximum: 3.8,
        curve: "linear",
        smoothingMs: 90,
      },
    },
  ],
};

function createPerformerConsoleProject(projectId?: Id): ProjectSnapshot {
  const speakers = [
    speaker("console-left", "演奏モニター左", { x: 1.3, y: 2 }, 0.1),
    speaker("console-right", "演奏モニター右", { x: 1.3, y: 4 }, -0.1),
  ];

  return projectFromPreset(
    "演奏コンソール",
    speakers,
    [],
    [performer({ x: 4.5, y: 3 })],
    {
      version: 1,
      nodes: [
        graphNode("Oscillator", "console-oscillator", { x: 40, y: 140 }, {
          frequencyHz: 184.99,
          gain: 0.06,
          waveform: "sine",
        }),
        graphNode("FeedbackDelay", "console-delay", { x: 250, y: 140 }, {
          delayMs: 210,
          feedback: 0.28,
          wet: 0.58,
        }),
        graphNode("Filter", "console-filter", { x: 460, y: 140 }, {
          cutoffHz: 2_200,
        }),
        graphNode("Saturation", "console-saturation", { x: 670, y: 140 }, {
          drive: 1.4,
        }),
        graphNode("Gain", "console-gain", { x: 880, y: 140 }, {
          gain: 0.42,
        }),
        graphNode(
          "SpeakerOutput",
          "console-left-output",
          { x: 1_090, y: 70 },
          { speakerId: "console-left", gain: 0.62 },
        ),
        graphNode(
          "SpeakerOutput",
          "console-right-output",
          { x: 1_090, y: 220 },
          { speakerId: "console-right", gain: 0.62 },
        ),
      ],
      edges: [
        edge(
          "console-oscillator-delay",
          "console-oscillator",
          "console-delay",
        ),
        edge("console-delay-filter", "console-delay", "console-filter"),
        edge(
          "console-filter-saturation",
          "console-filter",
          "console-saturation",
        ),
        edge("console-saturation-gain", "console-saturation", "console-gain"),
        edge("console-gain-left", "console-gain", "console-left-output"),
        edge("console-gain-right", "console-gain", "console-right-output"),
      ],
    },
    projectId,
    { performanceLayout: consolePerformanceLayout },
  );
}

export const advancedProjectPresets: readonly ProjectPreset[] = [
  {
    id: "four-corner-chord",
    category: "space",
    title: "四隅の和音",
    summary: "部屋の四隅から別々の音程が鳴り、歩く場所で和音の重心が変わります。",
    signalFlow: "4音源 → 個別音量 → 四隅のスピーカー",
    tags: ["4スピーカー", "和音"],
    createProject: createFourCornerChordProject,
  },
  {
    id: "triangle-conversation",
    category: "space",
    title: "三角形の対話",
    summary: "三角形の部屋で、低音・反復・粒子という3つの声を聴き比べます。",
    signalFlow: "3つの音色 → 個別加工 → 三角形のスピーカー",
    tags: ["変形ルーム", "3音色"],
    createProject: createTriangleConversationProject,
  },
  {
    id: "moving-constellation",
    category: "space",
    title: "動く人の星座",
    summary: "軌道・漂い・音反応で動く3人が、聴こえ方を刻々と変化させます。",
    signalFlow: "ノイズ粒子 → 空間分配 → 3スピーカー ＋ 動く身体",
    tags: ["人物が動く", "六角形"],
    createProject: createMovingConstellationProject,
  },
  {
    id: "two-mic-cascade",
    category: "feedback",
    title: "2マイク・カスケード",
    summary: "2本の仮想マイクを別々に加工して重ね、部屋へ安全に戻します。",
    signalFlow: "2マイク → フィルター／粒子 → 反復 → 左右スピーカー",
    tags: ["2マイク", "再帰"],
    createProject: createTwoMicCascadeProject,
  },
  {
    id: "split-spectrum",
    category: "texture",
    title: "スプリット・スペクトラム",
    summary: "同じ音を暗い帯域と明るい反復へ分け、左右で質感を対比します。",
    signalFlow: "歪み音源 → 暗い枝／明るい枝 → 左右スピーカー",
    tags: ["左右非対称", "帯域"],
    createProject: createSplitSpectrumProject,
  },
  {
    id: "metallic-rain",
    category: "texture",
    title: "メタリック・レイン",
    summary: "金属的なノイズを3種類の短い遅延へ散らし、雨粒の層を作ります。",
    signalFlow: "ノイズ → 高域と歪み → 3つの短い遅延 → 3スピーカー",
    tags: ["金属質", "3ディレイ"],
    createProject: createMetallicRainProject,
  },
  {
    id: "pulse-orbit",
    category: "rhythm",
    title: "パルス・オービット",
    summary: "2つの矩形波が時間差で四方を巡り、中央から動くと軌道が崩れます。",
    signalFlow: "2パルス → 4つの時間差 → 四方のスピーカー",
    tags: ["4スピーカー", "時間差"],
    createProject: createPulseOrbitProject,
  },
  {
    id: "performer-console",
    category: "performance",
    title: "演奏コンソール",
    summary: "音程・明るさ・反復・音量・空間を、最初から演奏できるセットです。",
    signalFlow: "演奏ノブ → 音源／反復／音色 → 左右スピーカー",
    tags: ["5コントロール", "すぐ演奏"],
    createProject: createPerformerConsoleProject,
  },
];
