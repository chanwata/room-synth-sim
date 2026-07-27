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

const modes: ReadonlyArray<{ id: AppMode; label: string; description: string }> = [
  {
    id: "edit",
    label: "Edit",
    description: "Room, entities, graph, and history editing workspace.",
  },
  {
    id: "preview",
    label: "Preview",
    description: "Compact movement and listening preview.",
  },
  {
    id: "experience",
    label: "Experience",
    description: "Full-screen listening and analysis experience.",
  },
  {
    id: "developer",
    label: "Developer",
    description: "Audio paths, meters, runtime state, and diagnostics.",
  },
];

type OperationState =
  | "idle"
  | "working"
  | "saved"
  | "autosaved"
  | "loaded"
  | "exported"
  | "imported"
  | "recovered"
  | "error";

export function App() {
  const mode = useAppStore((state) => state.mode);
  const setMode = useAppStore((state) => state.setMode);
  const audioStatus = useAppStore((state) => state.audioStatus);
  const setAudioStatus = useAppStore((state) => state.setAudioStatus);
  const emergencyMuted = useAppStore((state) => state.emergencyMuted);
  const setEmergencyMuted = useAppStore((state) => state.setEmergencyMuted);
  const project = useAppStore((state) => state.project);
  const replaceProject = useAppStore((state) => state.replaceProject);
  const setGraphErrors = useAppStore((state) => state.setGraphErrors);
  const assetData = useAppStore((state) => state.assetData);
  const setAssetData = useAppStore((state) => state.setAssetData);
  const [operation, setOperation] = useState<OperationState>("idle");
  const importInputRef = useRef<HTMLInputElement>(null);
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

  const startAudio = async () => {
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
      setEmergencyMuted(false);
      setAudioStatus("ready");
    } catch {
      setAudioStatus("error");
    }
  };

  const emergencyStop = () => {
    audioEngine.emergencyStop();
    setEmergencyMuted(true);
    setAudioStatus("muted");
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
      const recovered = await loadLatestRecoverySnapshot(project.id);
      if (recovered === undefined) {
        throw new Error("No recovery snapshot exists.");
      }
      replaceProject(recovered);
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

  return (
    <div className={`app-shell mode-${mode}`}>
      <header className="topbar">
        <div>
          <p className="eyebrow">Spatial instrument laboratory</p>
          <h1>Room Synth</h1>
        </div>
        <div className="audio-controls">
          <span className={`status status-${audioStatus}`}>
            Audio: {audioStatus}
          </span>
          <button className="button-secondary" type="button" onClick={startAudio}>
            Start Audio
          </button>
          <button
            aria-pressed={emergencyMuted}
            className="emergency-button"
            type="button"
            onClick={emergencyStop}
          >
            Emergency Stop
          </button>
        </div>
      </header>

      <div className="app-navigation">
        <nav aria-label="Application modes" className="mode-tabs">
          {modes.map((candidate) => (
            <button
              aria-current={candidate.id === mode ? "page" : undefined}
              className={candidate.id === mode ? "mode-tab active" : "mode-tab"}
              key={candidate.id}
              type="button"
              onClick={() => setMode(candidate.id)}
            >
              {candidate.label}
            </button>
          ))}
        </nav>
        <div className="project-toolbar">
          <button type="button" onClick={saveCurrentProject}>
            Save
          </button>
          <button type="button" onClick={loadCurrentProject}>
            Load
          </button>
          <button type="button" onClick={exportPackage}>
            Export .roomsynth
          </button>
          <button type="button" onClick={() => importInputRef.current?.click()}>
            Import
          </button>
          <button type="button" onClick={recoverProject}>
            Recover
          </button>
          <input
            accept=".roomsynth,application/zip"
            aria-label="Import roomsynth package"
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
          <output aria-live="polite">Storage: {operation}</output>
        </div>
      </div>

      <div className="mode-heading">
        <p className="eyebrow">{currentMode?.label} mode</p>
        <h2>{currentMode?.description}</h2>
      </div>

      <main className={`workspace workspace-${mode}`}>
        {mode === "edit" ? <EditorWorkspace paths={paths} /> : null}
        {mode === "preview" ? <SpatialWorkspace compact paths={paths} /> : null}
        {mode === "experience" ? <SpatialWorkspace paths={paths} /> : null}
        {mode === "developer" ? (
          <section className="developer-workspace">
            <div className="diagnostic-card">
              <p className="eyebrow">AudioWorklet</p>
              <strong>{audioStatus}</strong>
              <span>Emergency mute: {emergencyMuted ? "engaged" : "clear"}</span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">Runtime meter</p>
              <strong>{diagnostics.peak.toFixed(3)}</strong>
              <span>
                RMS {diagnostics.rms.toFixed(3)} · CPU{" "}
                {(diagnostics.cpuLoad * 100).toFixed(1)}% · dropouts{" "}
                {diagnostics.dropoutCount}
              </span>
              <span>
                Fault{" "}
                {diagnostics.fault === null
                  ? "none"
                  : `${diagnostics.fault.code}: ${diagnostics.fault.message}`}
              </span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">Scene</p>
              <strong>
                {project.speakers.length} /{" "}
                {project.virtualMicrophones.length} / {project.bodies.length}
              </strong>
              <span>speakers / microphones / bodies</span>
            </div>
            <div className="diagnostic-card">
              <p className="eyebrow">Acoustic paths</p>
              <strong>{paths.length}</strong>
              <span>independent ear paths</span>
            </div>
            <div className="developer-paths">
              {paths.map((path) => (
                <div key={path.id}>
                  <code>{path.id}</code>
                  <span>{(path.delaySeconds * 1_000).toFixed(2)} ms</span>
                  <span>gain {path.gain.toFixed(4)}</span>
                  <span>
                    walls {path.crossedWallIds.length} · bodies{" "}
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
