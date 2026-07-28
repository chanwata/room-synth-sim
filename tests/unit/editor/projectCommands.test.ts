import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import {
  addEntity,
  deleteEntity,
  duplicateEntity,
  setEntityPosition,
  setRoomVertex,
  setWallMaterial,
} from "../../../src/editor/commands/projectCommands";

function projectFixture() {
  return structuredClone(sampleProject);
}

describe("project editor commands", () => {
  it("moves an entity without mutating the source project", () => {
    const project = projectFixture();
    const speaker = project.speakers[0];
    expect(speaker).toBeDefined();
    if (speaker === undefined) {
      return;
    }

    const moved = setEntityPosition(
      { kind: "speaker", id: speaker.id },
      { x: 3, y: 2 },
    )(project);

    expect(moved.speakers[0]?.position).toEqual({ x: 3, y: 2 });
    expect(project.speakers[0]?.position).not.toEqual({ x: 3, y: 2 });
  });

  it("keeps wall material assignments when a room vertex moves", () => {
    const project = projectFixture();
    const glass = project.materials.find(
      (material) => material.id === "material-glass",
    );
    const wall = project.room.walls[0];
    expect(glass).toBeDefined();
    expect(wall).toBeDefined();
    if (glass === undefined || wall === undefined) {
      return;
    }

    const withGlass = setWallMaterial(wall.id, glass.id)(project);
    const moved = setRoomVertex(0, { x: -1, y: 0 })(withGlass);

    expect(moved.room.polygon[0]).toEqual({ x: -1, y: 0 });
    expect(moved.room.walls[0]?.materialId).toBe(glass.id);
    expect(moved.room.walls.at(-1)?.end).toEqual({ x: -1, y: 0 });
  });

  it("adds, duplicates, and deletes entities", () => {
    const project = projectFixture();
    const added = addEntity("body", { x: 2, y: 2 }, "performer");
    const withPerformer = added.command(project);
    expect(withPerformer.bodies).toHaveLength(project.bodies.length + 1);

    if (added.selection.kind !== "body") {
      throw new Error("Expected a body selection.");
    }
    const bodySelection = added.selection;
    const duplication = duplicateEntity(bodySelection);
    expect(duplication).not.toBeNull();
    if (duplication === null) {
      return;
    }
    const withDuplicate = duplication.command(withPerformer);
    expect(withDuplicate.bodies).toHaveLength(project.bodies.length + 2);

    const deleted = deleteEntity(bodySelection)(withDuplicate);
    expect(
      deleted.bodies.some((body) => body.id === bodySelection.id),
    ).toBe(false);
  });

  it("keeps speaker output nodes in sync with spatial speakers", () => {
    const project = projectFixture();
    const added = addEntity("speaker", { x: 2, y: 2 });
    const withSpeaker = added.command(project);
    expect(added.selection.kind).toBe("speaker");
    if (added.selection.kind !== "speaker") {
      throw new Error("Expected a speaker selection.");
    }
    const speakerId = added.selection.id;
    const outputNode = withSpeaker.synthGraph.nodes.find(
      (node) =>
        node.type === "SpeakerOutput" &&
        node.params.speakerId === speakerId,
    );
    expect(outputNode).toBeDefined();
    expect(
      withSpeaker.synthGraph.edges.some(
        (edge) => edge.targetNodeId === outputNode?.id,
      ),
    ).toBe(true);

    const duplication = duplicateEntity({
      kind: "speaker",
      id: speakerId,
    });
    expect(duplication).not.toBeNull();
    if (duplication === null || outputNode === undefined) {
      return;
    }
    const withDuplicate = duplication.command(withSpeaker);
    if (duplication.selection.kind !== "speaker") {
      throw new Error("Expected a duplicated speaker selection.");
    }
    const duplicatedSpeakerId = duplication.selection.id;
    expect(
      withDuplicate.synthGraph.nodes.some(
        (node) =>
          node.type === "SpeakerOutput" &&
          node.params.speakerId === duplicatedSpeakerId,
      ),
    ).toBe(true);

    const withConnection = {
      ...withDuplicate,
      synthGraph: {
        ...withDuplicate.synthGraph,
        edges: [
          ...withDuplicate.synthGraph.edges,
          {
            id: "test-edge-new-speaker",
            sourceNodeId: "gain-1",
            sourcePort: "out",
            targetNodeId: outputNode.id,
            targetPort: "in",
          },
        ],
      },
    };
    const deleted = deleteEntity({
      kind: "speaker",
      id: speakerId,
    })(withConnection);
    expect(
      deleted.synthGraph.nodes.some((node) => node.id === outputNode.id),
    ).toBe(false);
    expect(
      deleted.synthGraph.edges.some(
        (edge) => edge.id === "test-edge-new-speaker",
      ),
    ).toBe(false);
  });

  it("creates a bound input when placing or duplicating a virtual microphone", () => {
    const project = projectFixture();
    const added = addEntity("microphone", { x: 3, y: 2 });
    const withMicrophone = added.command(project);
    if (added.selection.kind !== "microphone") {
      throw new Error("Expected a microphone selection.");
    }
    const microphoneId = added.selection.id;
    const inputNode = withMicrophone.synthGraph.nodes.find(
      (node) =>
        node.type === "VirtualMicrophone" &&
        node.params.microphoneId === microphoneId,
    );
    expect(inputNode).toBeDefined();
    expect(
      withMicrophone.synthGraph.edges.some(
        (edge) => edge.sourceNodeId === inputNode?.id,
      ),
    ).toBe(true);
    expect(
      withMicrophone.synthGraph.nodes.some(
        (node) =>
          node.type === "VirtualMicrophone" &&
          node.params.microphoneId === microphoneId,
      ),
    ).toBe(true);

    const duplication = duplicateEntity({
      kind: "microphone",
      id: microphoneId,
    });
    expect(duplication).not.toBeNull();
    if (duplication === null) {
      return;
    }
    const withDuplicate = duplication.command(withMicrophone);
    if (duplication.selection.kind !== "microphone") {
      throw new Error("Expected a duplicated microphone selection.");
    }
    const duplicatedMicrophoneId = duplication.selection.id;
    expect(
      withDuplicate.synthGraph.nodes.some(
        (node) =>
          node.type === "VirtualMicrophone" &&
          node.params.microphoneId === duplicatedMicrophoneId,
      ),
    ).toBe(true);

    const deleted = deleteEntity({
      kind: "microphone",
      id: microphoneId,
    })(withDuplicate);
    expect(
      deleted.synthGraph.nodes.some(
        (node) =>
          node.type === "VirtualMicrophone" &&
          node.params.microphoneId === microphoneId,
      ),
    ).toBe(false);
  });
});
