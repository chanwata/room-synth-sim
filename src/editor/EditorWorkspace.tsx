import type { AcousticPath } from "../simulation/acoustics/pathSolver";
import { useAppStore } from "../store/appStore";
import { EntityPalette } from "./EntityPalette";
import { Inspector } from "./Inspector";
import { SpatialCanvas } from "./canvas/SpatialCanvas";
import { GraphEditor } from "../graph-editor/GraphEditor";
import { PerformanceBuilder } from "../performance-ui/PerformanceBuilder";
import { HistoryManager } from "../history-ui/HistoryManager";
import { ProjectJsonEditor } from "./ProjectJsonEditor";
import { validateRoomPolygon } from "../simulation/geometry/roomValidation";
import { editorTabCopy } from "../app/localization";

interface EditorWorkspaceProps {
  paths: readonly AcousticPath[];
}

export function EditorWorkspace({ paths }: EditorWorkspaceProps) {
  const analysisLayers = useAppStore((state) => state.analysisLayers);
  const pastCount = useAppStore((state) => state.pastProjects.length);
  const futureCount = useAppStore((state) => state.futureProjects.length);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const editorTab = useAppStore((state) => state.editorTab);
  const setEditorTab = useAppStore((state) => state.setEditorTab);
  const project = useAppStore((state) => state.project);
  const roomIssues = validateRoomPolygon(project.room.polygon);

  return (
    <section className="editor-root">
      <nav className="editor-tabs" aria-label="編集する内容">
        {(["spatial", "graph"] as const).map(
          (tab, index) => (
            <button
              aria-label={editorTabCopy[tab].label}
              aria-current={editorTab === tab ? "page" : undefined}
              key={tab}
              type="button"
              onClick={() => setEditorTab(tab)}
            >
              <span aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              {editorTabCopy[tab].label}
            </button>
          ),
        )}
        <details
          className="advanced-editor-menu"
          open={
            editorTab === "performance" ||
            editorTab === "history"
          }
        >
          <summary>詳細機能</summary>
          <div>
            {(["performance", "history"] as const).map((tab) => (
              <button
                aria-label={editorTabCopy[tab].label}
                aria-current={editorTab === tab ? "page" : undefined}
                key={tab}
                type="button"
                onClick={() => setEditorTab(tab)}
              >
                {editorTabCopy[tab].label}
              </button>
            ))}
          </div>
        </details>
      </nav>
      <div className="workspace-introduction">
        <strong>{editorTabCopy[editorTab].label}</strong>
        <span>{editorTabCopy[editorTab].description}</span>
      </div>
      {editorTab === "spatial" ? (
        <div className="editor-workspace">
          <EntityPalette />
          <div className="canvas-column">
            <div className="editor-toolbar">
              <span>部屋のキャンバス（単位: メートル）</span>
              {roomIssues.length > 0 ? (
                <span className="room-warning">
                  {roomIssues.map((issue) => issue.code).join(" · ")}
                </span>
              ) : null}
              <div>
                <button disabled={pastCount === 0} type="button" onClick={undo}>
                  元に戻す
                </button>
                <button
                  disabled={futureCount === 0}
                  type="button"
                  onClick={redo}
                >
                  やり直す
                </button>
              </div>
            </div>
            <SpatialCanvas
              analysisLayers={analysisLayers}
              interactiveMode="edit"
              paths={paths}
              showTechnicalLayers
            />
            <ProjectJsonEditor />
          </div>
          <Inspector />
        </div>
      ) : null}
      {editorTab === "graph" ? <GraphEditor /> : null}
      {editorTab === "performance" ? (
        <PerformanceBuilder />
      ) : null}
      {editorTab === "history" ? (
        <HistoryManager />
      ) : null}
    </section>
  );
}
