import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../../src/app/App";
import { sampleProject } from "../../src/domain/project/project";
import { useAppStore } from "../../src/store/appStore";

describe("App shell", () => {
  beforeEach(() => {
    useAppStore.setState({
      mode: "edit",
      audioStatus: "idle",
      emergencyMuted: false,
      project: structuredClone(sampleProject),
      selected: null,
      monitorBodyId: sampleProject.bodies[0]?.id ?? null,
      presentationMode: "analysis",
      pastProjects: [],
      futureProjects: [],
      editorTab: "spatial",
      graphErrors: [],
      gestureLog: [],
    });
  });

  it("switches between application modes", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(
      screen.getByRole("heading", {
        name: "Compact movement and listening preview.",
      }),
    ).toBeInTheDocument();
  });

  it("keeps emergency stop available before audio startup", () => {
    render(<App />);

    const emergencyStop = screen.getByRole("button", {
      name: "Emergency Stop",
    });
    fireEvent.click(emergencyStop);

    expect(emergencyStop).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Audio: muted")).toBeInTheDocument();
  });

  it("adds an entity and exposes it through the inspector", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "+ Speaker" }));

    expect(screen.getByDisplayValue("New Speaker")).toBeInTheDocument();
    expect(useAppStore.getState().project.speakers).toHaveLength(2);
  });

  it("hides analysis controls in listening mode", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Experience" }));

    expect(screen.getByText("Speaker → ear paths")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Listening" }));

    expect(screen.queryByText("Speaker → ear paths")).not.toBeInTheDocument();
  });

  it("maps performance controls and records gesture history", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Performance" }));

    fireEvent.change(screen.getByLabelText("Tone"), {
      target: { value: "0.8" },
    });

    expect(
      useAppStore.getState().project.performanceLayout.controls[0]?.value,
    ).toBe(0.8);
    expect(useAppStore.getState().gestureLog).toHaveLength(1);
    expect(useAppStore.getState().gestureLog[0]).toEqual(
      expect.objectContaining({
        controlId: "control-frequency",
        phase: "change",
        value: 0.8,
      }),
    );
  });

  it("branches a history session without changing the original live session", () => {
    render(<App />);
    const originalSessionId =
      useAppStore.getState().project.history.currentSessionId;
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(screen.getByRole("button", { name: "Branch from here" }));

    const history = useAppStore.getState().project.history;
    expect(history.sessions).toHaveLength(2);
    expect(history.currentSessionId).not.toBe(originalSessionId);
    expect(history.sessions[0]?.id).toBe(originalSessionId);
    expect(history.sessions[1]?.parentSessionId).toBe(originalSessionId);
  });
});
