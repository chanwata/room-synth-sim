import type {
  Body,
  BodyRole,
  Speaker,
  VirtualMicrophone,
} from "../../domain/entities/entities";
import type {
  GraphNode,
  GraphNodeType,
} from "../../domain/graph/graph";
import { createGraphNode } from "../../domain/graph/nodeDefinitions";
import type { ProjectSnapshot } from "../../domain/project/project";
import { createWallsFromPolygon } from "../../domain/room/room";
import type { Id, Vec2 } from "../../domain/shared/types";

export type EntityKind = "speaker" | "microphone" | "body";

export type EditorSelection =
  | { kind: EntityKind; id: Id }
  | { kind: "room-vertex"; index: number }
  | { kind: "wall"; id: Id };

export type ProjectCommand = (project: ProjectSnapshot) => ProjectSnapshot;

function createId(prefix: string): Id {
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}

export function setEntityPosition(
  selection: Extract<EditorSelection, { kind: EntityKind }>,
  position: Vec2,
): ProjectCommand {
  return (project) => {
    if (selection.kind === "speaker") {
      return {
        ...project,
        speakers: project.speakers.map((speaker) =>
          speaker.id === selection.id ? { ...speaker, position } : speaker,
        ),
      };
    }
    if (selection.kind === "microphone") {
      return {
        ...project,
        virtualMicrophones: project.virtualMicrophones.map((microphone) =>
          microphone.id === selection.id
            ? { ...microphone, position }
            : microphone,
        ),
      };
    }
    return {
      ...project,
      bodies: project.bodies.map((body) =>
        body.id === selection.id ? { ...body, position } : body,
      ),
    };
  };
}

export function setEntityName(
  selection: Extract<EditorSelection, { kind: EntityKind }>,
  name: string,
): ProjectCommand {
  return (project) => {
    if (selection.kind === "speaker") {
      return {
        ...project,
        speakers: project.speakers.map((speaker) =>
          speaker.id === selection.id ? { ...speaker, name } : speaker,
        ),
      };
    }
    if (selection.kind === "microphone") {
      return {
        ...project,
        virtualMicrophones: project.virtualMicrophones.map((microphone) =>
          microphone.id === selection.id ? { ...microphone, name } : microphone,
        ),
      };
    }
    return {
      ...project,
      bodies: project.bodies.map((body) =>
        body.id === selection.id ? { ...body, name } : body,
      ),
    };
  };
}

export function setEntityOrientation(
  selection: Extract<EditorSelection, { kind: EntityKind }>,
  orientationRad: number,
): ProjectCommand {
  return (project) => {
    if (selection.kind === "speaker") {
      return {
        ...project,
        speakers: project.speakers.map((speaker) =>
          speaker.id === selection.id
            ? { ...speaker, orientationRad }
            : speaker,
        ),
      };
    }
    if (selection.kind === "microphone") {
      return {
        ...project,
        virtualMicrophones: project.virtualMicrophones.map((microphone) =>
          microphone.id === selection.id
            ? { ...microphone, orientationRad }
            : microphone,
        ),
      };
    }
    return {
      ...project,
      bodies: project.bodies.map((body) =>
        body.id === selection.id ? { ...body, orientationRad } : body,
      ),
    };
  };
}

export function setBodyBehavior(
  bodyId: Id,
  behaviorMode: Body["behaviorMode"],
): ProjectCommand {
  return (project) => ({
    ...project,
    bodies: project.bodies.map((body) =>
      body.id === bodyId ? { ...body, behaviorMode } : body,
    ),
  });
}

export function setRoomVertex(index: number, position: Vec2): ProjectCommand {
  return (project) => {
    if (project.room.polygon[index] === undefined) {
      return project;
    }

    const polygon = project.room.polygon.map((vertex, vertexIndex) =>
      vertexIndex === index ? position : vertex,
    );
    const fallbackMaterial = project.materials[0];
    if (fallbackMaterial === undefined) {
      return project;
    }

    const rebuiltWalls = createWallsFromPolygon(
      project.room.id,
      polygon,
      fallbackMaterial,
    ).map((wall, wallIndex) => {
      const previousWall = project.room.walls[wallIndex];
      return previousWall === undefined
        ? wall
        : {
            ...wall,
            id: previousWall.id,
            materialId: previousWall.materialId,
            transmissionGain: previousWall.transmissionGain,
            lowpassCutoffHz: previousWall.lowpassCutoffHz,
            enabled: previousWall.enabled,
          };
    });

    return {
      ...project,
      room: {
        ...project.room,
        polygon,
        walls: rebuiltWalls,
      },
    };
  };
}

export function insertRoomVertexAfter(index: number): ProjectCommand {
  return (project) => {
    const start = project.room.polygon[index];
    const end = project.room.polygon[(index + 1) % project.room.polygon.length];
    const fallbackMaterial = project.materials[0];
    if (start === undefined || end === undefined || fallbackMaterial === undefined) {
      return project;
    }

    const polygon = [...project.room.polygon];
    polygon.splice(index + 1, 0, {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
    });

    return {
      ...project,
      room: {
        ...project.room,
        polygon,
        walls: createWallsFromPolygon(
          project.room.id,
          polygon,
          fallbackMaterial,
        ),
      },
    };
  };
}

export function deleteRoomVertex(index: number): ProjectCommand {
  return (project) => {
    if (project.room.polygon.length <= 3) {
      return project;
    }
    const fallbackMaterial = project.materials[0];
    if (
      project.room.polygon[index] === undefined ||
      fallbackMaterial === undefined
    ) {
      return project;
    }

    const polygon = project.room.polygon.filter(
      (_vertex, vertexIndex) => vertexIndex !== index,
    );
    return {
      ...project,
      room: {
        ...project.room,
        polygon,
        walls: createWallsFromPolygon(
          project.room.id,
          polygon,
          fallbackMaterial,
        ),
      },
    };
  };
}

export function setWallMaterial(
  wallId: Id,
  materialId: Id,
): ProjectCommand {
  return (project) => {
    const material = project.materials.find(
      (candidate) => candidate.id === materialId,
    );
    if (material === undefined) {
      return project;
    }

    return {
      ...project,
      room: {
        ...project.room,
        walls: project.room.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                materialId: material.id,
                transmissionGain: material.transmissionGain,
                lowpassCutoffHz: material.lowpassCutoffHz,
              }
            : wall,
        ),
      },
    };
  };
}

function defaultSpeaker(position: Vec2): Speaker {
  const id = createId("speaker");
  return {
    id,
    name: "新しいスピーカー",
    position,
    orientationRad: 0,
    directivity: { type: "cardioid", rearAttenuationDb: -12 },
    maxGain: 0.8,
    delayMs: 0,
    enabled: true,
    graphOutputPortId: `${id}:output`,
  };
}

function defaultMicrophone(position: Vec2): VirtualMicrophone {
  const id = createId("microphone");
  return {
    id,
    name: "新しい仮想マイク",
    position,
    orientationRad: 0,
    directivity: { type: "omni" },
    sensitivity: 1,
    inputGain: 1,
    enabled: true,
    graphInputPortId: `${id}:input`,
  };
}

function defaultBody(position: Vec2, role: BodyRole): Body {
  const id = createId(role);
  return {
    id,
    name: role === "listener" ? "新しいリスナー" : "新しい演奏者",
    role,
    position,
    velocity: { x: 0, y: 0 },
    orientationRad: 0,
    radiusX: 0.22,
    radiusY: 0.16,
    earOffset: 0.09,
    behaviorMode: "static",
    enabled: true,
  };
}

function boundSpatialNode(
  type: Extract<GraphNodeType, "SpeakerOutput" | "VirtualMicrophone">,
  entityId: Id,
  nodeIndex: number,
): GraphNode {
  const node = createGraphNode(type, createId(type.toLowerCase()), {
    x: type === "VirtualMicrophone" ? 60 : 560,
    y: 120 + (nodeIndex % 5) * 90,
  });
  const bindingParameter =
    type === "SpeakerOutput" ? "speakerId" : "microphoneId";
  return {
    ...node,
    params: {
      ...node.params,
      [bindingParameter]: entityId,
    },
  };
}

function removeBoundSpatialNodes(
  project: ProjectSnapshot,
  type: Extract<GraphNodeType, "SpeakerOutput" | "VirtualMicrophone">,
  bindingParameter: "speakerId" | "microphoneId",
  entityId: Id,
): ProjectSnapshot["synthGraph"] {
  const removedNodeIds = new Set(
    project.synthGraph.nodes
      .filter(
        (node) =>
          node.type === type && node.params[bindingParameter] === entityId,
      )
      .map((node) => node.id),
  );
  return {
    ...project.synthGraph,
    nodes: project.synthGraph.nodes.filter(
      (node) => !removedNodeIds.has(node.id),
    ),
    edges: project.synthGraph.edges.filter(
      (edge) =>
        !removedNodeIds.has(edge.sourceNodeId) &&
        !removedNodeIds.has(edge.targetNodeId),
    ),
  };
}

export function addEntity(
  kind: EntityKind,
  position: Vec2,
  bodyRole: BodyRole = "listener",
): { command: ProjectCommand; selection: EditorSelection } {
  if (kind === "speaker") {
    const speaker = defaultSpeaker(position);
    return {
      command: (project) => {
        const outputNode = boundSpatialNode(
          "SpeakerOutput",
          speaker.id,
          project.synthGraph.nodes.length,
        );
        return {
          ...project,
          speakers: [...project.speakers, speaker],
          synthGraph: {
            ...project.synthGraph,
            nodes: [...project.synthGraph.nodes, outputNode],
          },
        };
      },
      selection: { kind, id: speaker.id },
    };
  }
  if (kind === "microphone") {
    const microphone = defaultMicrophone(position);
    return {
      command: (project) => {
        const inputNode = boundSpatialNode(
          "VirtualMicrophone",
          microphone.id,
          project.synthGraph.nodes.length,
        );
        return {
          ...project,
          virtualMicrophones: [
            ...project.virtualMicrophones,
            microphone,
          ],
          synthGraph: {
            ...project.synthGraph,
            nodes: [...project.synthGraph.nodes, inputNode],
          },
        };
      },
      selection: { kind, id: microphone.id },
    };
  }

  const body = defaultBody(position, bodyRole);
  return {
    command: (project) => ({
      ...project,
      bodies: [...project.bodies, body],
    }),
    selection: { kind, id: body.id },
  };
}

export function deleteEntity(
  selection: Extract<EditorSelection, { kind: EntityKind }>,
): ProjectCommand {
  return (project) => {
    if (selection.kind === "speaker") {
      return {
        ...project,
        speakers: project.speakers.filter(
          (speaker) => speaker.id !== selection.id,
        ),
        synthGraph: removeBoundSpatialNodes(
          project,
          "SpeakerOutput",
          "speakerId",
          selection.id,
        ),
      };
    }
    if (selection.kind === "microphone") {
      return {
        ...project,
        virtualMicrophones: project.virtualMicrophones.filter(
          (microphone) => microphone.id !== selection.id,
        ),
        synthGraph: removeBoundSpatialNodes(
          project,
          "VirtualMicrophone",
          "microphoneId",
          selection.id,
        ),
      };
    }
    return {
      ...project,
      bodies: project.bodies.filter((body) => body.id !== selection.id),
    };
  };
}

export function duplicateEntity(
  selection: Extract<EditorSelection, { kind: EntityKind }>,
): { command: ProjectCommand; selection: EditorSelection } | null {
  let duplicatedId: Id | null = null;

  const command: ProjectCommand = (project) => {
    if (selection.kind === "speaker") {
      const source = project.speakers.find(
        (speaker) => speaker.id === selection.id,
      );
      if (source === undefined) {
        return project;
      }
      duplicatedId = createId("speaker");
      const outputNode = boundSpatialNode(
        "SpeakerOutput",
        duplicatedId,
        project.synthGraph.nodes.length,
      );
      return {
        ...project,
        speakers: [
          ...project.speakers,
          {
            ...source,
            id: duplicatedId,
            name: `${source.name}のコピー`,
            position: { x: source.position.x + 0.25, y: source.position.y + 0.25 },
            graphOutputPortId: `${duplicatedId}:output`,
          },
        ],
        synthGraph: {
          ...project.synthGraph,
          nodes: [...project.synthGraph.nodes, outputNode],
        },
      };
    }

    if (selection.kind === "microphone") {
      const source = project.virtualMicrophones.find(
        (microphone) => microphone.id === selection.id,
      );
      if (source === undefined) {
        return project;
      }
      duplicatedId = createId("microphone");
      const inputNode = boundSpatialNode(
        "VirtualMicrophone",
        duplicatedId,
        project.synthGraph.nodes.length,
      );
      return {
        ...project,
        virtualMicrophones: [
          ...project.virtualMicrophones,
          {
            ...source,
            id: duplicatedId,
            name: `${source.name}のコピー`,
            position: { x: source.position.x + 0.25, y: source.position.y + 0.25 },
            graphInputPortId: `${duplicatedId}:input`,
          },
        ],
        synthGraph: {
          ...project.synthGraph,
          nodes: [...project.synthGraph.nodes, inputNode],
        },
      };
    }

    const source = project.bodies.find((body) => body.id === selection.id);
    if (source === undefined) {
      return project;
    }
    duplicatedId = createId(source.role);
    return {
      ...project,
      bodies: [
        ...project.bodies,
        {
          ...source,
          id: duplicatedId,
          name: `${source.name}のコピー`,
          position: { x: source.position.x + 0.25, y: source.position.y + 0.25 },
        },
      ],
    };
  };

  return {
    command,
    get selection() {
      return {
        kind: selection.kind,
        id: duplicatedId ?? selection.id,
      };
    },
  };
}
