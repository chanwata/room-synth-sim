import { describe, expect, it } from "vitest";
import { compileSynthGraph } from "../../../src/audio/compiler/compileGraph";
import { createDefaultSynthGraph } from "../../../src/domain/graph/defaultGraph";
import { createGraphNode } from "../../../src/domain/graph/nodeDefinitions";
import type { SynthGraph } from "../../../src/domain/graph/graph";

describe("synth graph compiler", () => {
  it("compiles the default graph in topological order", () => {
    const result = compileSynthGraph(createDefaultSynthGraph());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.graph.nodes.map((node) => node.type)).toEqual([
        "Oscillator",
        "Gain",
        "SpeakerOutput",
      ]);
      expect(result.graph.speakerOutputNodeIndices).toEqual([2]);
    }
  });

  it("rejects a zero-delay cycle", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("Gain", "gain-a", { x: 0, y: 0 }),
        createGraphNode("Gain", "gain-b", { x: 1, y: 0 }),
      ],
      edges: [
        {
          id: "a-b",
          sourceNodeId: "gain-a",
          sourcePort: "out",
          targetNodeId: "gain-b",
          targetPort: "in",
        },
        {
          id: "b-a",
          sourceNodeId: "gain-b",
          sourcePort: "out",
          targetNodeId: "gain-a",
          targetPort: "in",
        },
      ],
    };

    const result = compileSynthGraph(graph);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((error) => error.code)).toContain(
        "INVALID_CYCLE",
      );
    }
  });

  it("allows a cycle only through FeedbackDelay", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("Mixer", "mixer", { x: 0, y: 0 }),
        createGraphNode("FeedbackDelay", "feedback", { x: 1, y: 0 }),
        createGraphNode("SpeakerOutput", "speaker", { x: 2, y: 0 }),
      ],
      edges: [
        {
          id: "mixer-feedback",
          sourceNodeId: "mixer",
          sourcePort: "out",
          targetNodeId: "feedback",
          targetPort: "in",
        },
        {
          id: "feedback-mixer",
          sourceNodeId: "feedback",
          sourcePort: "out",
          targetNodeId: "mixer",
          targetPort: "in",
        },
        {
          id: "mixer-speaker",
          sourceNodeId: "mixer",
          sourcePort: "out",
          targetNodeId: "speaker",
          targetPort: "in",
        },
      ],
    };

    const result = compileSynthGraph(graph);
    expect(result.ok).toBe(true);
  });

  it("rejects audio-to-control port connections", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("Oscillator", "oscillator", { x: 0, y: 0 }),
        createGraphNode("Gain", "gain", { x: 1, y: 0 }),
      ],
      edges: [
        {
          id: "bad-signal",
          sourceNodeId: "oscillator",
          sourcePort: "out",
          targetNodeId: "gain",
          targetPort: "control",
        },
      ],
    };

    const result = compileSynthGraph(graph);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.code).toBe("SIGNAL_KIND_MISMATCH");
    }
  });
});
