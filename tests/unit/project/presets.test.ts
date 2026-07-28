import { describe, expect, it } from "vitest";
import { compileSynthGraph } from "../../../src/audio/compiler/compileGraph";
import { graphNodeDefinitions } from "../../../src/domain/graph/nodeDefinitions";
import { projectPresets } from "../../../src/domain/project/presets";

describe("project presets", () => {
  it("provides eight valid, fully patched example sets", () => {
    expect(projectPresets).toHaveLength(8);
    expect(new Set(projectPresets.map((preset) => preset.id)).size).toBe(8);

    for (const preset of projectPresets) {
      const project = preset.createProject(`test-${preset.id}`);
      expect(compileSynthGraph(project.synthGraph).ok).toBe(true);

      for (const node of project.synthGraph.nodes) {
        const definition = graphNodeDefinitions[node.type];
        const audioInputIds = definition.inputs
          .filter((port) => port.kind === "audio")
          .map((port) => port.id);
        const audioOutputIds = definition.outputs
          .filter((port) => port.kind === "audio")
          .map((port) => port.id);

        if (audioInputIds.length > 0) {
          expect(
            project.synthGraph.edges.some(
              (edge) =>
                edge.targetNodeId === node.id &&
                audioInputIds.includes(edge.targetPort),
            ),
            `${preset.id}: ${node.id} needs an audio input`,
          ).toBe(true);
        }
        if (audioOutputIds.length > 0) {
          expect(
            project.synthGraph.edges.some(
              (edge) =>
                edge.sourceNodeId === node.id &&
                audioOutputIds.includes(edge.sourcePort),
            ),
            `${preset.id}: ${node.id} needs an audio output`,
          ).toBe(true);
        }
      }

      for (const speaker of project.speakers) {
        expect(
          project.synthGraph.nodes.some(
            (node) =>
              node.type === "SpeakerOutput" &&
              node.params.speakerId === speaker.id,
          ),
        ).toBe(true);
      }

      for (const microphone of project.virtualMicrophones) {
        expect(
          project.synthGraph.nodes.some(
            (node) =>
              node.type === "VirtualMicrophone" &&
              node.params.microphoneId === microphone.id,
          ),
        ).toBe(true);
      }
    }
  });

  it("connects the room microphone back into the feedback set", () => {
    const preset = projectPresets.find(
      (candidate) => candidate.id === "microphone-feedback",
    );
    expect(preset).toBeDefined();
    if (preset === undefined) {
      return;
    }

    const graph = preset.createProject("feedback-test").synthGraph;
    const microphoneInput = graph.nodes.find(
      (node) => node.type === "VirtualMicrophone",
    );
    const speakerOutput = graph.nodes.find(
      (node) => node.type === "SpeakerOutput",
    );

    expect(microphoneInput).toBeDefined();
    expect(speakerOutput).toBeDefined();
    expect(
      graph.edges.some(
        (edge) => edge.sourceNodeId === microphoneInput?.id,
      ),
    ).toBe(true);
    expect(
      graph.edges.some(
        (edge) => edge.targetNodeId === speakerOutput?.id,
      ),
    ).toBe(true);
  });
});
