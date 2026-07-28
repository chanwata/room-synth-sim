import { describe, expect, it } from "vitest";
import { compileSynthGraph } from "../../../src/audio/compiler/compileGraph";
import { RealtimeGraphRuntime } from "../../../src/audio/worklet/graphRuntime";
import { graphNodeDefinitions } from "../../../src/domain/graph/nodeDefinitions";
import { projectPresets } from "../../../src/domain/project/presets";
import { validateRoomPolygon } from "../../../src/simulation/geometry/roomValidation";

describe("project presets", () => {
  it("provides sixteen valid, fully patched example sets", () => {
    expect(projectPresets).toHaveLength(16);
    expect(new Set(projectPresets.map((preset) => preset.id)).size).toBe(16);

    for (const preset of projectPresets) {
      const project = preset.createProject(`test-${preset.id}`);
      expect(compileSynthGraph(project.synthGraph).ok).toBe(true);
      expect(
        validateRoomPolygon(project.room.polygon).filter(
          (issue) => issue.severity === "error",
        ),
        `${preset.id}: room geometry must be valid`,
      ).toEqual([]);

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

      const graphNodes = new Map(
        project.synthGraph.nodes.map((node) => [node.id, node]),
      );
      for (const control of project.performanceLayout.controls) {
        for (const mapping of [control.mapping, control.secondaryMapping]) {
          if (mapping === undefined) {
            continue;
          }
          const targetNode = graphNodes.get(mapping.nodeId);
          expect(
            targetNode,
            `${preset.id}: ${control.id} needs a real mapping target`,
          ).toBeDefined();
          expect(
            Object.hasOwn(targetNode?.params ?? {}, mapping.parameter),
            `${preset.id}: ${control.id} needs an existing parameter`,
          ).toBe(true);
        }
      }
    }
  });

  it("covers distinct spatial, movement, microphone, and performance ideas", () => {
    expect(new Set(projectPresets.map((preset) => preset.category))).toEqual(
      new Set([
        "basic",
        "space",
        "texture",
        "rhythm",
        "feedback",
        "performance",
      ]),
    );

    const fourCorner = projectPresets
      .find((preset) => preset.id === "four-corner-chord")
      ?.createProject("four-corner-test");
    const triangle = projectPresets
      .find((preset) => preset.id === "triangle-conversation")
      ?.createProject("triangle-test");
    const constellation = projectPresets
      .find((preset) => preset.id === "moving-constellation")
      ?.createProject("constellation-test");
    const twoMicrophones = projectPresets
      .find((preset) => preset.id === "two-mic-cascade")
      ?.createProject("two-microphones-test");
    const consoleProject = projectPresets
      .find((preset) => preset.id === "performer-console")
      ?.createProject("console-test");

    expect(fourCorner?.speakers).toHaveLength(4);
    expect(triangle?.room.polygon).toHaveLength(3);
    expect(
      constellation?.bodies.filter(
        (body) => body.behaviorMode !== "static",
      ),
    ).toHaveLength(3);
    expect(twoMicrophones?.virtualMicrophones).toHaveLength(2);
    expect(consoleProject?.bodies[0]?.role).toBe("performer");
    expect(consoleProject?.performanceLayout.controls).toHaveLength(5);
  });

  it("renders a finite audible seed from every example set", () => {
    for (const preset of projectPresets) {
      const project = preset.createProject(`audio-${preset.id}`);
      const compiled = compileSynthGraph(project.synthGraph);
      expect(compiled.ok).toBe(true);
      if (!compiled.ok) {
        continue;
      }

      const runtime = new RealtimeGraphRuntime(48_000);
      runtime.configure(compiled.graph);
      let peak = 0;
      for (let sample = 0; sample < 28_800; sample += 1) {
        peak = Math.max(
          peak,
          Math.abs(runtime.processSample(sample % 128, 0.04)),
        );
      }

      expect(Number.isFinite(peak), `${preset.id}: peak must be finite`).toBe(
        true,
      );
      expect(peak, `${preset.id}: preset should make sound`).toBeGreaterThan(
        0.000_01,
      );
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
