import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useState } from "react";
import { audioEngine } from "../audio/facade/audioEngine";
import { compileSynthGraph } from "../audio/compiler/compileGraph";
import {
  graphNodeTypes,
  type GraphNodeType,
  type GraphParameterValue,
} from "../domain/graph/graph";
import { graphNodeDefinitions } from "../domain/graph/nodeDefinitions";
import {
  addGraphEdge,
  addGraphNode,
  deleteGraphElements,
  isSynthGraph,
  moveGraphNode,
  replaceSynthGraph,
  setGraphNodeBypass,
  setGraphNodeParameter,
} from "../editor/commands/graphCommands";
import { useAppStore } from "../store/appStore";
import { hashAssetData } from "../project-io/package/roomSynthPackage";

function parameterFromInput(
  current: GraphParameterValue,
  value: string,
  checked: boolean,
): GraphParameterValue {
  if (typeof current === "boolean") {
    return checked;
  }
  if (typeof current === "number") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : current;
  }
  return value;
}

function GraphJsonEditor() {
  const graph = useAppStore((state) => state.project.synthGraph);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const [draft, setDraft] = useState(() => JSON.stringify(graph, null, 2));
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    try {
      const parsed: unknown = JSON.parse(draft);
      if (!isSynthGraph(parsed)) {
        throw new Error("JSON does not match SynthGraph schema.");
      }
      executeProjectCommand(replaceSynthGraph(parsed));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invalid graph JSON.");
    }
  };

  return (
    <details className="graph-json">
      <summary>Graph JSON</summary>
      <textarea
        aria-label="Graph JSON"
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <button type="button" onClick={apply}>
        Apply JSON
      </button>
      {error === null ? null : <p className="validation-error">{error}</p>}
    </details>
  );
}

export function GraphEditor() {
  const graph = useAppStore((state) => state.project.synthGraph);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const setGraphErrors = useAppStore((state) => state.setGraphErrors);
  const graphErrors = useAppStore((state) => state.graphErrors);
  const [nodeType, setNodeType] = useState<GraphNodeType>("Gain");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [soloNodeId, setSoloNodeId] = useState<string | null>(null);
  const assetData = useAppStore((state) => state.assetData);
  const setAssetData = useAppStore((state) => state.setAssetData);

  const flowNodes = useMemo<Node[]>(
    () =>
      graph.nodes.map((node) => ({
        id: node.id,
        position: node.position,
        data: {
          label: `${node.type}${node.bypassed ? " · BYPASS" : ""}`,
        },
        className: `graph-node graph-node-${graphNodeDefinitions[node.type].category}`,
      })),
    [graph.nodes],
  );
  const flowEdges = useMemo<Edge[]>(
    () =>
      graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.sourceNodeId,
        target: edge.targetNodeId,
        animated:
          graph.nodes.find((node) => node.id === edge.targetNodeId)?.type ===
          "FeedbackDelay",
      })),
    [graph.edges, graph.nodes],
  );

  useEffect(() => {
    const result = compileSynthGraph(graph);
    setGraphErrors(result.ok ? [] : result.errors);
    if (result.ok) {
      audioEngine.configureGraph(graph);
    }
  }, [graph, setGraphErrors]);

  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId);

  const connect = (connection: Connection) => {
    if (connection.source === null || connection.target === null) {
      return;
    }
    const source = graph.nodes.find((node) => node.id === connection.source);
    const target = graph.nodes.find((node) => node.id === connection.target);
    if (source === undefined || target === undefined) {
      return;
    }

    const sourcePort =
      connection.sourceHandle ??
      graphNodeDefinitions[source.type].outputs[0]?.id;
    const targetPort =
      connection.targetHandle ??
      graphNodeDefinitions[target.type].inputs[0]?.id;
    if (sourcePort === undefined || targetPort === undefined) {
      return;
    }

    executeProjectCommand(
      addGraphEdge({
        id: `edge-${globalThis.crypto.randomUUID()}`,
        sourceNodeId: source.id,
        sourcePort,
        targetNodeId: target.id,
        targetPort,
      }),
    );
  };

  const addNode = () => {
    const result = addGraphNode(nodeType, {
      x: 100 + graph.nodes.length * 24,
      y: 120 + (graph.nodes.length % 4) * 90,
    });
    executeProjectCommand(result.command);
    setSelectedNodeId(result.nodeId);
  };

  const toggleSolo = () => {
    const nextSolo = soloNodeId === selectedNodeId ? null : selectedNodeId;
    setSoloNodeId(nextSolo);
    audioEngine.setSoloNode(nextSolo);
  };

  return (
    <section className="graph-workspace">
      <div className="graph-toolbar">
        <label>
          Node
          <select
            value={nodeType}
            onChange={(event) =>
              setNodeType(event.currentTarget.value as GraphNodeType)
            }
          >
            {graphNodeTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={addNode}>
          Add node
        </button>
        <span
          className={
            graphErrors.length === 0
              ? "graph-status valid"
              : "graph-status invalid"
          }
        >
          {graphErrors.length === 0
            ? "Graph valid"
            : `${graphErrors.length} compile error(s)`}
        </span>
      </div>

      <div className="graph-canvas">
        <ReactFlow
          deleteKeyCode={["Backspace", "Delete"]}
          edges={flowEdges}
          fitView
          nodes={flowNodes}
          onConnect={connect}
          onEdgesDelete={(edges) =>
            executeProjectCommand(
              deleteGraphElements(
                [],
                edges.map((edge) => edge.id),
              ),
            )
          }
          onNodeClick={(_event, node) => setSelectedNodeId(node.id)}
          onNodeDragStop={(_event, node) =>
            executeProjectCommand(moveGraphNode(node.id, node.position))
          }
          onNodesDelete={(nodes) => {
            executeProjectCommand(
              deleteGraphElements(
                nodes.map((node) => node.id),
                [],
              ),
            );
            setSelectedNodeId(null);
          }}
        >
          <Background color="#305541" gap={24} size={1} />
          <MiniMap pannable zoomable />
          <Controls />
        </ReactFlow>
      </div>

      <aside className="graph-inspector">
        <p className="eyebrow">Graph validation</p>
        {graphErrors.length === 0 ? (
          <p className="valid-copy">
            Topological compile succeeded. FeedbackDelay boundaries are safe.
          </p>
        ) : (
          <ul className="validation-list">
            {graphErrors.map((error) => (
              <li key={`${error.code}:${error.edgeId ?? error.nodeIds.join()}`}>
                <strong>{error.code}</strong>
                {error.message}
              </li>
            ))}
          </ul>
        )}

        {selectedNode === undefined ? (
          <p className="muted-copy">Select a node to edit parameters.</p>
        ) : (
          <div className="graph-node-inspector">
            <h3>{selectedNode.type}</h3>
            {Object.entries(selectedNode.params).map(([parameter, current]) => (
              <label key={parameter}>
                {parameter}
                <input
                  checked={
                    typeof current === "boolean" ? current : undefined
                  }
                  type={
                    typeof current === "boolean"
                      ? "checkbox"
                      : typeof current === "number"
                        ? "number"
                        : "text"
                  }
                  value={
                    typeof current === "boolean" ? undefined : String(current)
                  }
                  onChange={(event) => {
                    const value = parameterFromInput(
                      current,
                      event.currentTarget.value,
                      event.currentTarget.checked,
                    );
                    executeProjectCommand(
                      setGraphNodeParameter(
                        selectedNode.id,
                        parameter,
                        value,
                      ),
                    );
                    audioEngine.setNodeParameter(
                      selectedNode.id,
                      parameter,
                      value,
                    );
                  }}
                />
              </label>
            ))}
            {selectedNode.type === "AudioFile" ? (
              <label>
                Audio asset
                <input
                  accept="audio/*"
                  aria-label="Audio file"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file === undefined) {
                      return;
                    }
                    void (async () => {
                      const buffer = await file.arrayBuffer();
                      const bytes = new Uint8Array(buffer);
                      const hash = await hashAssetData(bytes);
                      const assetId = `asset-${globalThis.crypto.randomUUID()}`;
                      setAssetData({ ...assetData, [assetId]: bytes });
                      executeProjectCommand((project) => ({
                        ...setGraphNodeParameter(
                          selectedNode.id,
                          "assetId",
                          assetId,
                        )(project),
                        assets: [
                          ...project.assets,
                          {
                            id: assetId,
                            fileName: file.name,
                            mimeType: file.type || "application/octet-stream",
                            sha256: hash,
                            byteLength: bytes.byteLength,
                          },
                        ],
                      }));
                      await audioEngine.start();
                      audioEngine.configureGraph(
                        useAppStore.getState().project.synthGraph,
                      );
                      await audioEngine.decodeAndSetAudioFile(
                        selectedNode.id,
                        buffer,
                      );
                    })();
                  }}
                />
              </label>
            ) : null}
            <div className="inspector-actions">
              <button
                aria-pressed={selectedNode.bypassed ?? false}
                type="button"
                onClick={() => {
                  const bypassed = !(selectedNode.bypassed ?? false);
                  executeProjectCommand(
                    setGraphNodeBypass(selectedNode.id, bypassed),
                  );
                  audioEngine.setNodeBypass(selectedNode.id, bypassed);
                }}
              >
                Bypass
              </button>
              <button
                aria-pressed={soloNodeId === selectedNode.id}
                type="button"
                onClick={toggleSolo}
              >
                Solo
              </button>
            </div>
          </div>
        )}

        <GraphJsonEditor />
      </aside>
    </section>
  );
}
