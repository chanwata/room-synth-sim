import { describe, expect, it } from "vitest";
import { compileSynthGraph } from "../../../src/audio/compiler/compileGraph";
import { RealtimeGraphRuntime } from "../../../src/audio/worklet/graphRuntime";
import { createDefaultSynthGraph } from "../../../src/domain/graph/defaultGraph";
import { createGraphNode } from "../../../src/domain/graph/nodeDefinitions";
import type { SynthGraph } from "../../../src/domain/graph/graph";

function compileOrThrow(graph: SynthGraph) {
  const result = compileSynthGraph(graph);
  if (!result.ok) {
    throw new Error(result.errors.map((error) => error.message).join("\n"));
  }
  return result.graph;
}

describe("AudioWorklet graph runtime", () => {
  it("renders the default oscillator graph", () => {
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(createDefaultSynthGraph()));

    const samples = Array.from({ length: 128 }, (_unused, index) =>
      runtime.processSample(index, 0),
    );
    expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(0.05);
    expect(samples.every(Number.isFinite)).toBe(true);
  });

  it("applies live node parameter updates", () => {
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(createDefaultSynthGraph()));
    runtime.setNodeParameter("gain-1", "gain", 0);

    const samples = Array.from({ length: 128 }, (_unused, index) =>
      runtime.processSample(index, 0),
    );
    expect(samples.every((sample) => sample === 0)).toBe(true);
  });

  it("smooths live parameter updates inside the audio runtime", () => {
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(createDefaultSynthGraph()));
    runtime.setNodeParameter("gain-1", "gain", 0, 100);

    const firstBlock = Array.from({ length: 128 }, (_unused, index) =>
      runtime.processSample(index, 0),
    );
    expect(Math.max(...firstBlock.map(Math.abs))).toBeGreaterThan(0.05);

    let finalPeak = 0;
    for (let sample = 0; sample < 48_000; sample += 1) {
      const rendered = runtime.processSample(sample % 128, 0);
      if (sample >= 47_872) {
        finalPeak = Math.max(finalPeak, Math.abs(rendered));
      }
    }
    expect(finalPeak).toBeLessThan(0.001);
  });

  it("keeps a FeedbackDelay cycle finite and delayed", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("Oscillator", "oscillator", { x: 0, y: 0 }),
        createGraphNode("Mixer", "mixer", { x: 1, y: 0 }),
        {
          ...createGraphNode("FeedbackDelay", "feedback", { x: 2, y: 0 }),
          params: { delayMs: 2.7, feedback: 4, wet: 1 },
        },
        createGraphNode("SpeakerOutput", "speaker", { x: 3, y: 0 }),
      ],
      edges: [
        {
          id: "osc-mix",
          sourceNodeId: "oscillator",
          sourcePort: "out",
          targetNodeId: "mixer",
          targetPort: "in",
        },
        {
          id: "mix-feedback",
          sourceNodeId: "mixer",
          sourcePort: "out",
          targetNodeId: "feedback",
          targetPort: "in",
        },
        {
          id: "feedback-mix",
          sourceNodeId: "feedback",
          sourcePort: "out",
          targetNodeId: "mixer",
          targetPort: "in",
        },
        {
          id: "mix-speaker",
          sourceNodeId: "mixer",
          sourcePort: "out",
          targetNodeId: "speaker",
          targetPort: "in",
        },
      ],
    };
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(graph));

    let maximum = 0;
    for (let block = 0; block < 80; block += 1) {
      for (let index = 0; index < 128; index += 1) {
        maximum = Math.max(
          maximum,
          Math.abs(runtime.processSample(index, 0)),
        );
      }
    }
    expect(maximum).toBeGreaterThan(0);
    expect(maximum).toBeLessThan(4);
    expect(Number.isFinite(maximum)).toBe(true);
  });

  it("routes a virtual microphone through the graph", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("VirtualMicrophone", "mic", { x: 0, y: 0 }),
        createGraphNode("SpeakerOutput", "speaker", { x: 1, y: 0 }),
      ],
      edges: [
        {
          id: "mic-speaker",
          sourceNodeId: "mic",
          sourcePort: "out",
          targetNodeId: "speaker",
          targetPort: "in",
        },
      ],
    };
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(graph));

    expect(runtime.processSample(0, 0.5)).toBeCloseTo(0.2);
  });

  it("plays loaded AudioFile samples without main-thread block processing", () => {
    const graph: SynthGraph = {
      version: 1,
      nodes: [
        createGraphNode("AudioFile", "file", { x: 0, y: 0 }),
        createGraphNode("SpeakerOutput", "speaker", { x: 1, y: 0 }),
      ],
      edges: [
        {
          id: "file-speaker",
          sourceNodeId: "file",
          sourcePort: "out",
          targetNodeId: "speaker",
          targetPort: "in",
        },
      ],
    };
    const runtime = new RealtimeGraphRuntime(48_000);
    runtime.configure(compileOrThrow(graph));
    runtime.setAudioFileData("file", new Float32Array([0.25, -0.5]));

    expect(runtime.processSample(0, 0)).toBeCloseTo(0.25);
    expect(runtime.processSample(1, 0)).toBeCloseTo(-0.5);
    expect(runtime.processSample(2, 0)).toBeCloseTo(0.25);
  });
});
