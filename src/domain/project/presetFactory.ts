import type {
  BehaviorMode,
  Body,
  BodyRole,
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
import type { PerformanceLayout } from "../performance/performance";
import {
  createWallsFromPolygon,
  standardMaterialPresets,
} from "../room/room";
import type { Id, Vec2 } from "../shared/types";
import { sampleProject, type ProjectSnapshot } from "./project";

interface BodyOptions {
  id?: Id;
  name?: string;
  orientationRad?: number;
  behaviorMode?: BehaviorMode;
  path?: Vec2[];
}

interface PresetProjectOptions {
  roomName?: string;
  roomPolygon?: readonly Vec2[];
  wallMaterialId?: Id;
  performanceLayout?: PerformanceLayout;
}

export function graphNode(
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

export function edge(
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

export function speaker(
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

export function microphone(
  id: Id,
  name: string,
  position: Vec2,
  orientationRad = 0,
): VirtualMicrophone {
  return {
    id,
    name,
    position,
    orientationRad,
    directivity: { type: "omni" },
    sensitivity: 1,
    inputGain: 1,
    enabled: true,
    graphInputPortId: `${id}:input`,
  };
}

export function body(
  id: Id,
  name: string,
  role: BodyRole,
  position: Vec2,
  options: BodyOptions = {},
): Body {
  return {
    id: options.id ?? id,
    name: options.name ?? name,
    role,
    position,
    velocity: { x: 0, y: 0 },
    orientationRad: options.orientationRad ?? -Math.PI / 2,
    radiusX: 0.22,
    radiusY: 0.16,
    earOffset: 0.09,
    behaviorMode: options.behaviorMode ?? "static",
    path: options.path?.map((point) => ({ ...point })),
    enabled: true,
  };
}

export function listener(
  position: Vec2,
  options: BodyOptions = {},
): Body {
  return body("listener-1", "リスナー", "listener", position, options);
}

export function performer(
  position: Vec2,
  options: BodyOptions = {},
): Body {
  return body("performer-1", "演奏者", "performer", position, options);
}

export function projectFromPreset(
  name: string,
  speakers: Speaker[],
  virtualMicrophones: VirtualMicrophone[],
  bodies: Body[],
  synthGraph: SynthGraph,
  projectId?: Id,
  options: PresetProjectOptions = {},
): ProjectSnapshot {
  const project = structuredClone(sampleProject);
  const resolvedProjectId =
    projectId ?? `preset-${globalThis.crypto.randomUUID()}`;
  const roomPolygon = (options.roomPolygon ?? project.room.polygon).map(
    (point) => ({ ...point }),
  );
  const wallMaterial =
    standardMaterialPresets.find(
      (material) => material.id === options.wallMaterialId,
    ) ?? standardMaterialPresets[1];
  const roomId = `${resolvedProjectId}-room`;

  return {
    ...project,
    id: resolvedProjectId,
    name,
    updatedAt: new Date().toISOString(),
    room: {
      id: roomId,
      name: options.roomName ?? project.room.name,
      unit: "meter",
      polygon: roomPolygon,
      walls: createWallsFromPolygon(roomId, roomPolygon, wallMaterial),
    },
    speakers,
    virtualMicrophones,
    bodies,
    synthGraph,
    performanceLayout: structuredClone(
      options.performanceLayout ?? { version: 1, controls: [] },
    ),
    history: createInitialProjectHistory(),
    assets: [],
  };
}
