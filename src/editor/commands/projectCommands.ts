import type {
  Body,
  BodyRole,
  Speaker,
  VirtualMicrophone,
} from "../../domain/entities/entities";
import type {
  GraphEdge,
  GraphNode,
  GraphNodeType,
} from "../../domain/graph/graph";
import {
  createGraphNode,
  graphNodeDefinitions,
} from "../../domain/graph/nodeDefinitions";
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

function automaticEdge(
  sourceNodeId: Id,
  sourcePort: string,
  targetNodeId: Id,
  targetPort = "in",
): GraphEdge {
  return {
    id: createId("edge-auto"),
    sourceNodeId,
    sourcePort,
    targetNodeId,
    targetPort,
  };
}

function addAutoConnectedBoundNode(
  graph: ProjectSnapshot["synthGraph"],
  node: GraphNode,
): ProjectSnapshot["synthGraph"] {
  const graphWithNode = {
    ...graph,
    nodes: [...graph.nodes, node],
  };

  if (node.type === "SpeakerOutput") {
    const outputNodeIds = new Set(
      graph.nodes
        .filter(
          (candidate) =>
            candidate.type === "SpeakerOutput" ||
            candidate.type === "MonitorOutput",
        )
        .map((candidate) => candidate.id),
    );
    const existingOutputEdge = graph.edges.find((edge) =>
      outputNodeIds.has(edge.targetNodeId),
    );
    if (existingOutputEdge !== undefined) {
      return {
        ...graphWithNode,
        edges: [
          ...graph.edges,
          automaticEdge(
            existingOutputEdge.sourceNodeId,
            existingOutputEdge.sourcePort,
            node.id,
          ),
        ],
      };
    }

    const fallbackSource = [...graph.nodes].reverse().find((candidate) =>
      graphNodeDefinitions[candidate.type].outputs.some(
        (port) => port.kind === "audio",
      ),
    );
    const outputPort =
      fallbackSource === undefined
        ? undefined
        : graphNodeDefinitions[fallbackSource.type].outputs.find(
            (port) => port.kind === "audio",
          );
    return fallbackSource === undefined || outputPort === undefined
      ? graphWithNode
      : {
          ...graphWithNode,
          edges: [
            ...graph.edges,
            automaticEdge(fallbackSource.id, outputPort.id, node.id),
          ],
        };
  }

  if (node.type !== "VirtualMicrophone") {
    return graphWithNode;
  }

  const mixer = graph.nodes.find(
    (candidate) =>
      candidate.type === "Mixer" || candidate.type === "MatrixMixer",
  );
  if (mixer !== undefined) {
    return {
      ...graphWithNode,
      edges: [
        ...graph.edges,
        automaticEdge(node.id, "out", mixer.id),
      ],
    };
  }

  const speakerOutputIds = new Set(
    graph.nodes
      .filter((candidate) => candidate.type === "SpeakerOutput")
      .map((candidate) => candidate.id),
  );
  const outputEdge = graph.edges.find((edge) =>
    speakerOutputIds.has(edge.targetNodeId),
  );
  if (outputEdge === undefined) {
    return graphWithNode;
  }

  const outputNode = graph.nodes.find(
    (candidate) => candidate.id === outputEdge.targetNodeId,
  );
  const mixerNode = createGraphNode("Mixer", createId("mixer-auto"), {
    x:
      outputNode === undefined
        ? node.position.x + 220
        : Math.max(node.position.x + 180, outputNode.position.x - 200),
    y:
      outputNode === undefined
        ? node.position.y
        : (node.position.y + outputNode.position.y) / 2,
  });
  return {
    ...graphWithNode,
    nodes: [...graphWithNode.nodes, mixerNode],
    edges: [
      ...graph.edges.filter((edge) => edge.id !== outputEdge.id),
      automaticEdge(
        outputEdge.sourceNodeId,
        outputEdge.sourcePort,
        mixerNode.id,
      ),
      automaticEdge(node.id, "out", mixerNode.id),
      automaticEdge(mixerNode.id, "out", outputEdge.targetNodeId),
    ],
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
          synthGraph: addAutoConnectedBoundNode(
            project.synthGraph,
            outputNode,
          ),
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
          synthGraph: addAutoConnectedBoundNode(
            project.synthGraph,
            inputNode,
          ),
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
        synthGraph: addAutoConnectedBoundNode(
          project.synthGraph,
          outputNode,
        ),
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
        synthGraph: addAutoConnectedBoundNode(
          project.synthGraph,
          inputNode,
        ),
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
