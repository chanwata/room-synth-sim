import type {
  GraphEdge,
  GraphNode,
  GraphNodeType,
  GraphParameterValue,
  SynthGraph,
} from "../../domain/graph/graph";
import { graphNodeTypes } from "../../domain/graph/graph";
import { createGraphNode } from "../../domain/graph/nodeDefinitions";
import type { Vec2 } from "../../domain/shared/types";
import type { ProjectCommand } from "./projectCommands";

function graphCommand(
  update: (graph: SynthGraph) => SynthGraph,
): ProjectCommand {
  return (project) => ({
    ...project,
    synthGraph: update(project.synthGraph),
  });
}

export function replaceSynthGraph(graph: SynthGraph): ProjectCommand {
  return graphCommand(() => structuredClone(graph));
}

export function addGraphNode(
  type: GraphNodeType,
  position: Vec2,
  initialParams: Readonly<Record<string, GraphParameterValue>> = {},
): { command: ProjectCommand; nodeId: string } {
  const nodeId = `${type.toLowerCase()}-${globalThis.crypto.randomUUID()}`;
  const createdNode = createGraphNode(type, nodeId, position);
  const node = {
    ...createdNode,
    params: { ...createdNode.params, ...initialParams },
  };
  return {
    nodeId,
    command: graphCommand((graph) => ({
      ...graph,
      nodes: [...graph.nodes, node],
    })),
  };
}

export function moveGraphNode(
  nodeId: string,
  position: Vec2,
): ProjectCommand {
  return graphCommand((graph) => ({
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === nodeId ? { ...node, position } : node,
    ),
  }));
}

export function setGraphNodeParameter(
  nodeId: string,
  parameter: string,
  value: GraphParameterValue,
): ProjectCommand {
  return graphCommand((graph) => ({
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === nodeId
        ? { ...node, params: { ...node.params, [parameter]: value } }
        : node,
    ),
  }));
}

export function setGraphNodeBypass(
  nodeId: string,
  bypassed: boolean,
): ProjectCommand {
  return graphCommand((graph) => ({
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === nodeId ? { ...node, bypassed } : node,
    ),
  }));
}

export function addGraphEdge(edge: GraphEdge): ProjectCommand {
  return graphCommand((graph) => ({
    ...graph,
    edges: [...graph.edges, edge],
  }));
}

export function deleteGraphElements(
  nodeIds: readonly string[],
  edgeIds: readonly string[],
): ProjectCommand {
  const nodeIdSet = new Set(nodeIds);
  const edgeIdSet = new Set(edgeIds);
  return graphCommand((graph) => ({
    ...graph,
    nodes: graph.nodes.filter((node) => !nodeIdSet.has(node.id)),
    edges: graph.edges.filter(
      (edge) =>
        !edgeIdSet.has(edge.id) &&
        !nodeIdSet.has(edge.sourceNodeId) &&
        !nodeIdSet.has(edge.targetNodeId),
    ),
  }));
}

export function isSynthGraph(value: unknown): value is SynthGraph {
  if (
    typeof value !== "object" ||
    value === null ||
    !("version" in value) ||
    value.version !== 1 ||
    !("nodes" in value) ||
    !Array.isArray(value.nodes) ||
    !("edges" in value) ||
    !Array.isArray(value.edges)
  ) {
    return false;
  }

  return (
    value.nodes.every(
      (node: unknown): node is GraphNode =>
        typeof node === "object" &&
        node !== null &&
        "id" in node &&
        typeof node.id === "string" &&
        "type" in node &&
        typeof node.type === "string" &&
        graphNodeTypes.some((type) => type === node.type) &&
        "position" in node &&
        typeof node.position === "object" &&
        node.position !== null &&
        "params" in node &&
        typeof node.params === "object" &&
        node.params !== null &&
        "enabled" in node &&
        typeof node.enabled === "boolean",
    ) &&
    value.edges.every(
      (edge: unknown): edge is GraphEdge =>
        typeof edge === "object" &&
        edge !== null &&
        "id" in edge &&
        typeof edge.id === "string" &&
        "sourceNodeId" in edge &&
        typeof edge.sourceNodeId === "string" &&
        "sourcePort" in edge &&
        typeof edge.sourcePort === "string" &&
        "targetNodeId" in edge &&
        typeof edge.targetNodeId === "string" &&
        "targetPort" in edge &&
        typeof edge.targetPort === "string",
    )
  );
}
