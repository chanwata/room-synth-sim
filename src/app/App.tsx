import { useCallback, useEffect, useRef, useState } from "react";
import {
  audioEngine,
  type AudioDiagnostics,
} from "../audio/facade/audioEngine";
import { EditorWorkspace } from "../editor/EditorWorkspace";
import { SpatialWorkspace } from "../experience/SpatialWorkspace";
import { useSpatialAudio } from "../experience/listening/useSpatialAudio";
import { useHistoryCapture } from "../experience/listening/useHistoryCapture";
import {
  loadProject,
  loadLatestRecoverySnapshot,
  saveProject,
  saveRecoverySnapshot,
} from "../project-io/indexeddb/projectRepository";
import {
  buildPackageInWorker,
  importPackageInWorker,
} from "../project-io/package/packageWorkerClient";
import { useAutosave } from "../project-io/autosave/useAutosave";
import { useUndoRedoShortcuts } from "../editor/controls/useUndoRedoShortcuts";
import { useAppStore, type AppMode } from "../store/appStore";
import type { ProjectPreset } from "../domain/project/presets";
import { FirstRunGuide } from "./FirstRunGuide";
import { PresetLibrary } from "./PresetLibrary";
import {
  audioStatusLabels,
  modeCopy,
  operationLabels,
} from "./localization";

const modes = (Object.keys(modeCopy) as AppMode[]).map((id) => ({
  id,
  ...modeCopy[id],
}));
const primaryModeIds = ["preview", "edit"] as const;
const primaryModes = primaryModeIds.map((id) => ({
  id,
  ...modeCopy[id],
}));

const presetRecoveryStorageKey =
  "room-synth-preset-recovery-project-id";

type OperationState =
  | "idle"
  | "working"
  | "saved"
  | "autosaved"
  | "loaded"
  | "exported"
  | "imported"
  | "recovered"
  | "preset"
  | "error";

export function App() {
  const mode = useAppStore((state) => state.mode);
  const setMode = useAppStore((state) => state.setMode);
  const setPresentationMode = useAppStore(
    (state) => state.setPresentationMode,
  );
  const audioStatus = useAppStore((state) => state.audioStatus);
  const setAudioStatus = useAppStore((state) => state.setAudioStatus);
  const emergencyMuted = useAppStore((state) => state.emergencyMuted);
  const setEmergencyMuted = useAppStore((state) => state.setEmergencyMuted);
  const project = useAppStore((state) => state.project);
  const replaceProject = useAppStore((state) => state.replaceProject);
  const setEditorTab = useAppStore((state) => state.setEditorTab);
  const setGraphErrors = useAppStore((state) => state.setGraphErrors);
  const assetData = useAppStore((state) => state.assetData);
  const setAssetData = useAppStore((state) => state.setAssetData);
  const [operation, setOperation] = useState<OperationState>("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(
    () =>
      window.localStorage?.getItem("room-synth-guide-dismissed") !== "true",
  );
  const [presetLibraryOpen, setPresetLibraryOpen] = useState(false);
  const [presetRecoveryProjectId, setPresetRecoveryProjectId] = useState<
    string | null
  >(
    () =>
      window.localStorage?.getItem(presetRecoveryStorageKey) ?? null,
  );
  const importInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const [diagnostics, setDiagnostics] = useState<AudioDiagnostics>({
    peak: 0,
    rms: 0,
    cpuLoad: 0,
    dropoutCount: 0,
    fault: null,
  });
  const { paths, spatialState } = useSpatialAudio();
  useHistoryCapture();
  useUndoRedoShortcuts();
  const handleAutosaved = useCallback(() => setOperation("autosaved"), []);
  useAutosave(project, handleAutosaved);

  const currentMode =
    modes.find((candidate) => candidate.id === mode) ?? modes[0];
  const focusWorkspace = () => {
    window.requestAnimationFrame(() => {
      workspaceRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      workspaceRef.current?.focus({ preventScroll: true });
    });
  };

  const closeGuide = () => {
    window.localStorage?.setItem("room-synth-guide-dismissed", "true");
    setGuideOpen(false);
  };

  const openGuide = () => {
    window.localStorage?.removeItem("room-synth-guide-dismissed");
    setPresetLibraryOpen(false);
    setGuideOpen(true);
  };

  const openPresetLibrary = () => {
    setGuideOpen(false);
    setPresetLibraryOpen(true);
  };

  useEffect(
    () =>
      audioEngine.subscribeDiagnostics((nextDiagnostics) => {
        setDiagnostics(nextDiagnostics);
        if (nextDiagnostics.fault !== null) {
          setEmergencyMuted(true);
          setAudioStatus("error");
        }
      }),
    [setAudioStatus, setEmergencyMuted],
  );

  useEffect(() => {
    if (audioStatus === "ready") {
      const result = audioEngine.configureGraph(project.synthGraph);
      setGraphErrors(result.ok ? [] : result.errors);
    }
  }, [audioStatus, project.synthGraph, setGraphErrors]);

  const startAudio = async (): Promise<boolean> => {
    setAudioError(null);
    setAudioStatus("starting");
    try {
      await audioEngine.start();
      const graphResult = audioEngine.configureGraph(project.synthGraph);
      if (!graphResult.ok) {
        setGraphErrors(graphResult.errors);
        throw new Error("Synth graph could not compile.");
      }
      audioEngine.updateSpatialState(spatialState);
      await audioEngine.ping();
      await audioEngine.waitForRender();
      setEmergencyMuted(false);
      setAudioStatus("ready");
      return true;
    } catch {
      setAudioStatus("error");
      setAudioError(
        "音声を開始できませんでした。端末の音量と出力先を確認して、もう一度お試しください。",
      );
      return false;
    }
  };

  const emergencyStop = () => {
    audioEngine.emergencyStop();
    setAudioError(null);
    setEmergencyMuted(true);
    setAudioStatus("muted");
  };

  const openListening = () => {
    setPresentationMode("listening");
    setMode("preview");
    setGuideOpen(false);
    focusWorkspace();
  };

  const startGuidedListening = async () => {
    setPresentationMode("listening");
    setMode("preview");
    setGuideOpen(false);
    focusWorkspace();
    await startAudio();
  };

  const openEditor = () => {
    setMode("edit");
    setGuideOpen(false);
    focusWorkspace();
  };

  const saveCurrentProject = async () => {
    setOperation("working");
    try {
      await Promise.all([saveProject(project), saveRecoverySnapshot(project)]);
      setOperation("saved");
    } catch {
      setOperation("error");
    }
  };

  const exportPackage = async () => {
    setOperation("working");
    try {
      const bytes = await buildPackageInWorker(
        project,
        project.assets.flatMap((asset) => {
          const data = assetData[asset.id];
          return data === undefined
            ? []
            : [
                {
                  id: asset.id,
                  fileName: asset.fileName,
                  mimeType: asset.mimeType,
                  data,
                },
              ];
        }),
      );
      const blob = new Blob([bytes.slice().buffer], {
        type: "application/vnd.room-synth+zip",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${project.name.replaceAll(/[^a-zA-Z0-9_-]+/g, "-")}.roomsynth`;
      anchor.click();
      URL.revokeObjectURL(url);
      setOperation("exported");
    } catch {
      setOperation("error");
    }
  };

  const importPackage = async (file: File) => {
    setOperation("working");
    try {
      const imported = await importPackageInWorker(
        new Uint8Array(await file.arrayBuffer()),
      );
      await saveRecoverySnapshot(project);
      replaceProject(imported.project);
      setAssetData(Object.fromEntries(imported.assets));
      await saveProject(imported.project);
      setOperation("imported");
    } catch {
      setOperation("error");
    }
  };

  const recoverProject = async () => {
    setOperation("working");
    try {
      const recovered = await loadLatestRecoverySnapshot(
        presetRecoveryProjectId ?? project.id,
      );
      if (recovered === undefined) {
        throw new Error("No recovery snapshot exists.");
      }
      replaceProject(recovered);
      if (presetRecoveryProjectId !== null) {
        window.localStorage?.removeItem(presetRecoveryStorageKey);
        setPresetRecoveryProjectId(null);
      }
      setOperation("recovered");
    } catch {
      setOperation("error");
    }
  };

  const loadCurrentProject = async () => {
    setOperation("working");
    try {
      const loadedProject = await loadProject(project.id);
      if (loadedProject === undefined) {
        throw new Error("Project is not saved.");
      }
      replaceProject(loadedProject);
      setOperation("loaded");
    } catch {
      setOperation("error");
    }
  };

  const loadPreset = async (preset: ProjectPreset) => {
    setOperation("working");
    try {
      await saveRecoverySnapshot(project);
      window.localStorage?.setItem(
        presetRecoveryStorageKey,
        project.id,
      );
      setPresetRecoveryProjectId(project.id);
      const nextProject = preset.createProject();
      replaceProject(nextProject);
      setAssetData({});
      setMode("edit");
      setEditorTab("spatial");
      setPresetLibraryOpen(false);
      await saveProject(nextProject);
      setOperation("preset");
    } catch {
      setOperation("error");
    }
  };

  return (
    <div className={`app-shell mode-${mode}`}>
      <header className="topbar">
        <div className="brand-lockup">
          <div aria-hidden="true" className="brand-geometry">
            <span className="brand-circle" />
            <span className="brand-square" />
            <span className="brand-triangle" />
          </div>
          <div>
            <p className="eyebrow">空間を演奏するシミュレーター</p>
            <h1>Room Synth</h1>
          </div>
        </div>
        <div className="audio-controls">
          <span className={`status status-${audioStatus}`}>
            音声: {audioStatusLabels[audioStatus]}
          </span>
          <button
            className="audio-start-button"
            disabled={audioStatus === "starting"}
            type="button"
            onClick={startAudio}
          >
            {audioStatus === "ready" ? "音声オン ✓" : "音声をオンにする"}
          </button>
          <button
            aria-pressed={emergencyMuted}
            className={
              emergencyMuted
                ? "emergency-button emergency-active"
                : "emergency-button"
            }
            type="button"
            onClick={() =>
              emergencyMuted ? void startAudio() : emergencyStop()
            }
          >
            {emergencyMuted ? "音を再開" : "緊急停止"}
          </button>
          {audioError === null ? null : (
            <span className="audio-error" role="alert">
              {audioError}
            </span>
          )}
        </div>
      </header>

      <div className="app-navigation">
        <nav aria-label="使い方を選ぶ" className="mode-tabs">
          {primaryModes.map((candidate, index) => (
            <button
              aria-label={candidate.label}
              aria-current={candidate.id === mode ? "page" : undefined}
              className={candidate.id === mode ? "mode-tab active" : "mode-tab"}
              key={candidate.id}
              type="button"
              onClick={() =>
                candidate.id === "preview"
                  ? openListening()
                  : openEditor()
              }
            >
              <span aria-hidden="true" className="nav-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{candidate.label}</span>
            </button>
          ))}
        </nav>
        <div className="project-toolbar">
          <button
            aria-expanded={presetLibraryOpen}
            className="preset-button"
            type="button"
            onClick={() =>
              presetLibraryOpen
                ? setPresetLibraryOpen(false)
                : openPresetLibrary()
            }
          >
            セット例
          </button>
          <button className="help-button" type="button" onClick={openGuide}>
            ？ 使い方
          </button>
          <details className="toolbar-menu project-menu">
            <summary>プロジェクト</summary>
            <div className="toolbar-menu-panel">
              <button
                className="save-action"
                type="button"
                onClick={saveCurrentProject}
              >
                端末に保存
              </button>
              <button
                className="load-action"
                type="button"
                onClick={loadCurrentProject}
              >
                端末の保存を開く
              </button>
              <button
                className="export-action"
                type="button"
                onClick={exportPackage}
              >
                ファイルに書き出す
              </button>
              <button
                className="import-action"
                type="button"
                onClick={() => importInputRef.current?.click()}
              >
                ファイルを読み込む
              </button>
              <button
                className="recover-action"
                type="button"
                onClick={recoverProject}
              >
                直前の状態に戻す
              </button>
            </div>
          </details>
          <details className="toolbar-menu advanced-menu">
            <summary>詳細</summary>
            <div className="toolbar-menu-panel">
              <button type="button" onClick={() => setMode("developer")}>
                音声を診断する
              </button>
            </div>
          </details>
          <input
            accept=".roomsynth,application/zip"
            aria-label="Room Synthファイルを読み込む"
            className="file-input"
            ref={importInputRef}
            type="file"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file !== undefined) {
                void importPackage(file);
              }
              event.currentTarget.value = "";
            }}
          />
          <output aria-live="polite">{operationLabels[operation]}</output>
        </div>
      </div>

      <div className="mode-heading">
        <div>
          <p className="eyebrow">{currentMode?.label}</p>
        </div>
        <h2>{currentMode?.description}</h2>
      </div>

      {presetLibraryOpen ? (
        <PresetLibrary
          onClose={() => setPresetLibraryOpen(false)}
          onSelect={(preset) => void loadPreset(preset)}
        />
      ) : null}

      {guideOpen ? (
        <FirstRunGuide
          audioStatus={audioStatus}
          onClose={closeGuide}
          onOpenEditor={openEditor}
          onOpenPresets={openPresetLibrary}
          onStartListening={() => void startGuidedListening()}
        />
      ) : null}

      <main
        className={`workspace workspace-${mode}`}
        ref={workspaceRef}
        tabIndex={-1}
      >
        {mode === "edit" ? <EditorWorkspace paths={paths} /> : null}
        {mode === "preview" ? <SpatialWorkspace paths={paths} /> : null}
        {mode === "experience" ? <SpatialWorkspace paths={paths} /> : null}
        {mode === "developer" ? (
          <section className="developer-workspace">
            <div className="diagnostic-card">
              <p className="eyebrow">音声エンジン</p>
              <strong>{audioStatusLabels[audioStatus]}</strong>
              <span>緊急停止: {emergencyMuted ? "作動中" : "解除"}</span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">実行時メーター</p>
              <strong>{diagnostics.peak.toFixed(3)}</strong>
              <span>
                RMS {diagnostics.rms.toFixed(3)} · CPU{" "}
                {(diagnostics.cpuLoad * 100).toFixed(1)}% · 音切れ{" "}
                {diagnostics.dropoutCount}
              </span>
              <span>
                障害:{" "}
                {diagnostics.fault === null
                  ? "なし"
                  : `${diagnostics.fault.code}: ${diagnostics.fault.message}`}
              </span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">シーン</p>
              <strong>
                {project.speakers.length} /{" "}
                {project.virtualMicrophones.length} / {project.bodies.length}
              </strong>
              <span>スピーカー / 仮想マイク / 人</span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">音の経路</p>
              <strong>{paths.length}</strong>
              <span>左右の耳へ届く経路</span>
            </div>
            <div className="developer-paths">
              {paths.map((path) => (
                <div key={path.id}>
                  <code>{path.id}</code>
                  <span>{(path.delaySeconds * 1_000).toFixed(2)} ms</span>
                  <span>音量 {path.gain.toFixed(4)}</span>
                  <span>
                    壁 {path.crossedWallIds.length} · 人{" "}
                    {path.occludingBodyIds.length}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
