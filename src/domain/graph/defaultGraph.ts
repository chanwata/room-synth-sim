import { createGraphNode } from "./nodeDefinitions";
import type { SynthGraph } from "./graph";

export function createDefaultSynthGraph(): SynthGraph {
  return {
    version: 1,
    nodes: [
      createGraphNode("Oscillator", "oscillator-1", { x: 40, y: 80 }),
      createGraphNode("Gain", "gain-1", { x: 280, y: 80 }),
      createGraphNode("SpeakerOutput", "speaker-output-1", { x: 520, y: 80 }),
    ],
    edges: [
      {
        id: "edge-oscillator-gain",
        sourceNodeId: "oscillator-1",
        sourcePort: "out",
        targetNodeId: "gain-1",
        targetPort: "in",
      },
      {
        id: "edge-gain-speaker",
        sourceNodeId: "gain-1",
        sourcePort: "out",
        targetNodeId: "speaker-output-1",
        targetPort: "in",
      },
    ],
  };
}
