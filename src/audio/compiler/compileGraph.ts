import type {
  GraphEdge,
  GraphNode,
  SynthGraph,
} from "../../domain/graph/graph";
import { graphNodeDefinitions } from "../../domain/graph/nodeDefinitions";

export type GraphCompileErrorCode =
  | "DUPLICATE_NODE_ID"
  | "MISSING_SOURCE_NODE"
  | "MISSING_TARGET_NODE"
  | "INVALID_SOURCE_PORT"
  | "INVALID_TARGET_PORT"
  | "SIGNAL_KIND_MISMATCH"
  | "MULTIPLE_INPUT_CONNECTIONS"
  | "INVALID_CYCLE";

export interface GraphCompileError {
  code: GraphCompileErrorCode;
  message: string;
  nodeIds: string[];
  edgeId?: string;
}

export interface CompiledGraphNode {
  id: string;
  type: GraphNode["type"];
  params: GraphNode["params"];
  enabled: boolean;
  bypassed: boolean;
  incomingNodeIndices: number[];
}

export interface CompiledSynthGraph {
  version: 1;
  nodes: CompiledGraphNode[];
  speakerOutputNodeIndices: number[];
  monitorOutputNodeIndices: number[];
}

export type GraphCompileResult =
  | { ok: true; graph: CompiledSynthGraph }
  | { ok: false; errors: GraphCompileError[] };

function validateEdges(
  graph: SynthGraph,
  nodesById: ReadonlyMap<string, GraphNode>,
): GraphCompileError[] {
  const errors: GraphCompileError[] = [];
  const inputConnectionCounts = new Map<string, number>();

  for (const edge of graph.edges) {
    const source = nodesById.get(edge.sourceNodeId);
    const target = nodesById.get(edge.targetNodeId);
    if (source === undefined) {
      errors.push({
        code: "MISSING_SOURCE_NODE",
        message: `Edge ${edge.id} references a missing source node.`,
        nodeIds: [edge.sourceNodeId],
        edgeId: edge.id,
      });
      continue;
    }
    if (target === undefined) {
      errors.push({
        code: "MISSING_TARGET_NODE",
        message: `Edge ${edge.id} references a missing target node.`,
        nodeIds: [edge.targetNodeId],
        edgeId: edge.id,
      });
      continue;
    }

    const sourcePort = graphNodeDefinitions[source.type].outputs.find(
      (port) => port.id === edge.sourcePort,
    );
    const targetPort = graphNodeDefinitions[target.type].inputs.find(
      (port) => port.id === edge.targetPort,
    );
    if (sourcePort === undefined) {
      errors.push({
        code: "INVALID_SOURCE_PORT",
        message: `Node ${source.id} has no output port ${edge.sourcePort}.`,
        nodeIds: [source.id],
        edgeId: edge.id,
      });
      continue;
    }
    if (targetPort === undefined) {
      errors.push({
        code: "INVALID_TARGET_PORT",
        message: `Node ${target.id} has no input port ${edge.targetPort}.`,
        nodeIds: [target.id],
        edgeId: edge.id,
      });
      continue;
    }
    if (sourcePort.kind !== targetPort.kind) {
      errors.push({
        code: "SIGNAL_KIND_MISMATCH",
        message: `Cannot connect ${sourcePort.kind} to ${targetPort.kind}.`,
        nodeIds: [source.id, target.id],
        edgeId: edge.id,
      });
    }

    const inputKey = `${target.id}:${targetPort.id}`;
    const inputCount = (inputConnectionCounts.get(inputKey) ?? 0) + 1;
    inputConnectionCounts.set(inputKey, inputCount);
    if (!targetPort.multiple && inputCount > 1) {
      errors.push({
        code: "MULTIPLE_INPUT_CONNECTIONS",
        message: `Input ${inputKey} accepts only one connection.`,
        nodeIds: [target.id],
        edgeId: edge.id,
      });
    }
  }

  return errors;
}

function topologicalNodeIds(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): { orderedIds: string[]; cycleIds: string[] } {
  const indegree = new Map(nodes.map((node) => [node.id, 0]));
  const outgoing = new Map<string, string[]>();

  for (const edge of edges) {
    const target = nodes.find((node) => node.id === edge.targetNodeId);
    if (
      target === undefined ||
      graphNodeDefinitions[target.type].statefulBoundary
    ) {
      continue;
    }
    indegree.set(edge.targetNodeId, (indegree.get(edge.targetNodeId) ?? 0) + 1);
    const targets = outgoing.get(edge.sourceNodeId) ?? [];
    targets.push(edge.targetNodeId);
    outgoing.set(edge.sourceNodeId, targets);
  }

  const queue = nodes
    .filter((node) => (indegree.get(node.id) ?? 0) === 0)
    .map((node) => node.id);
  const orderedIds: string[] = [];
  for (let queueIndex = 0; queueIndex < queue.length; queueIndex += 1) {
    const id = queue[queueIndex];
    if (id === undefined) {
      continue;
    }
    orderedIds.push(id);
    for (const targetId of outgoing.get(id) ?? []) {
      const nextIndegree = (indegree.get(targetId) ?? 0) - 1;
      indegree.set(targetId, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(targetId);
      }
    }
  }

  return {
    orderedIds,
    cycleIds: nodes
      .map((node) => node.id)
      .filter((id) => !orderedIds.includes(id)),
  };
}

export function compileSynthGraph(graph: SynthGraph): GraphCompileResult {
  const errors: GraphCompileError[] = [];
  const nodesById = new Map<string, GraphNode>();
  for (const node of graph.nodes) {
    if (nodesById.has(node.id)) {
      errors.push({
        code: "DUPLICATE_NODE_ID",
        message: `Node id ${node.id} is duplicated.`,
        nodeIds: [node.id],
      });
    }
    nodesById.set(node.id, node);
  }

  errors.push(...validateEdges(graph, nodesById));
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const topology = topologicalNodeIds(graph.nodes, graph.edges);
  if (topology.cycleIds.length > 0) {
    return {
      ok: false,
      errors: [
        {
          code: "INVALID_CYCLE",
          message:
            "Graph cycles must pass through a FeedbackDelay stateful boundary.",
          nodeIds: topology.cycleIds,
        },
      ],
    };
  }

  const orderedNodes = topology.orderedIds
    .map((id) => nodesById.get(id))
    .filter((node): node is GraphNode => node !== undefined);
  const indexById = new Map(
    orderedNodes.map((node, index) => [node.id, index]),
  );
  const compiledNodes: CompiledGraphNode[] = orderedNodes.map((node) => ({
    id: node.id,
    type: node.type,
    params: { ...node.params },
    enabled: node.enabled,
    bypassed: node.bypassed ?? false,
    incomingNodeIndices: graph.edges
      .filter((edge) => edge.targetNodeId === node.id)
      .map((edge) => indexById.get(edge.sourceNodeId))
      .filter((index): index is number => index !== undefined),
  }));

  return {
    ok: true,
    graph: {
      version: 1,
      nodes: compiledNodes,
      speakerOutputNodeIndices: compiledNodes
        .map((node, index) => (node.type === "SpeakerOutput" ? index : -1))
        .filter((index) => index >= 0),
      monitorOutputNodeIndices: compiledNodes
        .map((node, index) => (node.type === "MonitorOutput" ? index : -1))
        .filter((index) => index >= 0),
    },
  };
}
