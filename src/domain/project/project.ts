import type {
  Body,
  Speaker,
  VirtualMicrophone,
} from "../entities/entities";
import {
  createWallsFromPolygon,
  standardMaterialPresets,
  type MaterialPreset,
  type Room,
} from "../room/room";
import type { Id, Vec2 } from "../shared/types";
import type { SynthGraph } from "../graph/graph";
import { createDefaultSynthGraph } from "../graph/defaultGraph";
import {
  createDefaultPerformanceLayout,
  type PerformanceLayout,
} from "../performance/performance";
import {
  createInitialProjectHistory,
  type ProjectHistory,
} from "../history/history";

export interface ProjectAssetDescriptor {
  id: Id;
  fileName: string;
  mimeType: string;
  sha256: string;
  byteLength: number;
}

export interface ProjectSnapshot {
  id: Id;
  name: string;
  schemaVersion: 1;
  updatedAt: string;
  room: Room;
  materials: MaterialPreset[];
  speakers: Speaker[];
  virtualMicrophones: VirtualMicrophone[];
  bodies: Body[];
  synthGraph: SynthGraph;
  performanceLayout: PerformanceLayout;
  history: ProjectHistory;
  assets: ProjectAssetDescriptor[];
}

const samplePolygon: Vec2[] = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 0, y: 6 },
];
const sampleWallMaterial = standardMaterialPresets[1];

export const sampleProject: ProjectSnapshot = {
  id: "sample-project",
  name: "First Room",
  schemaVersion: 1,
  updatedAt: "2026-07-27T00:00:00.000Z",
  room: {
    id: "sample-room",
    name: "Studio",
    unit: "meter",
    polygon: samplePolygon,
    walls: createWallsFromPolygon(
      "sample-room",
      samplePolygon,
      sampleWallMaterial,
    ),
  },
  materials: standardMaterialPresets.map((material) => ({ ...material })),
  speakers: [
    {
      id: "speaker-1",
      name: "Speaker 1",
      position: { x: 1.5, y: 3 },
      orientationRad: 0,
      directivity: { type: "cardioid", rearAttenuationDb: -12 },
      maxGain: 0.8,
      delayMs: 0,
      enabled: true,
      graphOutputPortId: "graph-output-1",
    },
  ],
  virtualMicrophones: [
    {
      id: "microphone-1",
      name: "Virtual Microphone 1",
      position: { x: 6.5, y: 3 },
      orientationRad: Math.PI,
      directivity: { type: "omni" },
      sensitivity: 1,
      inputGain: 1,
      enabled: true,
      graphInputPortId: "graph-input-1",
    },
  ],
  bodies: [
    {
      id: "listener-1",
      name: "Listener 1",
      role: "listener",
      position: { x: 4, y: 4 },
      velocity: { x: 0, y: 0 },
      orientationRad: -Math.PI / 2,
      radiusX: 0.22,
      radiusY: 0.16,
      earOffset: 0.09,
      behaviorMode: "static",
      enabled: true,
    },
  ],
  synthGraph: createDefaultSynthGraph(),
  performanceLayout: createDefaultPerformanceLayout(),
  history: createInitialProjectHistory(),
  assets: [],
};
