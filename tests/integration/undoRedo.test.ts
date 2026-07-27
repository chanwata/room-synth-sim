import { beforeEach, describe, expect, it } from "vitest";
import { sampleProject } from "../../src/domain/project/project";
import { setEntityPosition } from "../../src/editor/commands/projectCommands";
import { useAppStore } from "../../src/store/appStore";

describe("command history", () => {
  beforeEach(() => {
    useAppStore.setState({
      project: structuredClone(sampleProject),
      pastProjects: [],
      futureProjects: [],
      transactionStart: null,
    });
  });

  it("undoes and redoes an exact domain command", () => {
    const speaker = sampleProject.speakers[0];
    expect(speaker).toBeDefined();
    if (speaker === undefined) {
      return;
    }
    const state = useAppStore.getState();
    state.executeProjectCommand(
      setEntityPosition(
        { kind: "speaker", id: speaker.id },
        { x: 7, y: 4 },
      ),
    );
    expect(
      useAppStore.getState().project.speakers[0]?.position,
    ).toEqual({ x: 7, y: 4 });

    useAppStore.getState().undo();
    expect(
      useAppStore.getState().project.speakers[0]?.position,
    ).toEqual(speaker.position);

    useAppStore.getState().redo();
    expect(
      useAppStore.getState().project.speakers[0]?.position,
    ).toEqual({ x: 7, y: 4 });
  });
});
