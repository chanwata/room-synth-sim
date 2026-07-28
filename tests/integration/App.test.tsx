import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../../src/app/App";
import { sampleProject } from "../../src/domain/project/project";
import { saveRecoverySnapshot } from "../../src/project-io/indexeddb/projectRepository";
import { useAppStore } from "../../src/store/appStore";

describe("App shell", () => {
  beforeEach(() => {
    window.localStorage?.clear();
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

    fireEvent.click(screen.getByRole("button", { name: "聴く" }));

    expect(
      screen.getByRole("heading", {
        name: "音のある部屋を、すぐに歩いて試します。",
      }),
    ).toBeInTheDocument();
  });

  it("shows a reusable first-run guide", () => {
    render(<App />);

    expect(
      screen.getByRole("region", { name: "はじめてガイド" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "あとで見る" }));
    expect(
      screen.queryByRole("region", { name: "はじめてガイド" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "？ 使い方" }));
    expect(
      screen.getByRole("region", { name: "はじめてガイド" }),
    ).toBeInTheDocument();
  });

  it("keeps emergency stop available before audio startup", () => {
    render(<App />);

    const emergencyStop = screen.getByRole("button", {
      name: "緊急停止",
    });
    fireEvent.click(emergencyStop);

    expect(emergencyStop).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("音声: 緊急停止中")).toBeInTheDocument();
  });

  it("adds an entity and exposes it through the inspector", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "+ スピーカー" }));

    expect(screen.getByDisplayValue("新しいスピーカー")).toBeInTheDocument();
    expect(useAppStore.getState().project.speakers).toHaveLength(2);
  });

  it("loads a stereo example set and keeps its named outputs", async () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: /^セット例$/ }),
    );
    expect(
      screen.getByRole("region", { name: "セット例" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "「ステレオ」を読み込む",
      }),
    );

    await waitFor(() =>
      expect(useAppStore.getState().project.name).toBe("ステレオセット"),
    );
    expect(useAppStore.getState().project.speakers).toHaveLength(2);
    expect(
      useAppStore
        .getState()
        .project.synthGraph.nodes.filter(
          (node) => node.type === "SpeakerOutput",
        ),
    ).toHaveLength(2);
    await waitFor(() =>
      expect(
        screen.getByText("セット例を読み込みました"),
      ).toBeInTheDocument(),
    );

    await saveRecoverySnapshot(useAppStore.getState().project);
    fireEvent.click(
      screen.getByRole("button", { name: "直前の状態に戻す" }),
    );
    await waitFor(() =>
      expect(useAppStore.getState().project.name).toBe(
        sampleProject.name,
      ),
    );
  });

  it("hides analysis controls in listening mode", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "聴く" }));

    expect(
      screen.queryByText("スピーカーから耳までの経路"),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "分析を表示" }),
    );
    expect(
      screen.getByText("スピーカーから耳までの経路"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "シンプル" }));

    expect(
      screen.queryByText("スピーカーから耳までの経路"),
    ).not.toBeInTheDocument();
  });

  it("maps performance controls and records gesture history", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "演奏パネル" }));

    fireEvent.change(screen.getByLabelText("音の高さ"), {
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
    fireEvent.click(screen.getByRole("button", { name: "履歴" }));
    fireEvent.click(
      screen.getByRole("button", { name: "この時点から分岐" }),
    );

    const history = useAppStore.getState().project.history;
    expect(history.sessions).toHaveLength(2);
    expect(history.currentSessionId).not.toBe(originalSessionId);
    expect(history.sessions[0]?.id).toBe(originalSessionId);
    expect(history.sessions[1]?.parentSessionId).toBe(originalSessionId);
  });
});
