import { describe, expect, it } from "vitest";
import { compileSynthGraph } from "../../../src/audio/compiler/compileGraph";
import { projectPresets } from "../../../src/domain/project/presets";

describe("project presets", () => {
  it("provides four valid and spatially bound example sets", () => {
    expect(projectPresets).toHaveLength(4);

    for (const preset of projectPresets) {
      const project = preset.createProject(`test-${preset.id}`);
      expect(compileSynthGraph(project.synthGraph).ok).toBe(true);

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
