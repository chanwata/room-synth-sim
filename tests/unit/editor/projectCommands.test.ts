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
});
