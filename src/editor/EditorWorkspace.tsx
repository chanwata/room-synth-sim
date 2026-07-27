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
      <nav className="editor-tabs" aria-label="Editor workspaces">
        {(["spatial", "graph", "performance", "history"] as const).map(
          (tab) => (
            <button
              aria-current={editorTab === tab ? "page" : undefined}
              key={tab}
              type="button"
              onClick={() => setEditorTab(tab)}
            >
              {tab[0]?.toUpperCase()}
              {tab.slice(1)}
            </button>
          ),
        )}
      </nav>
      {editorTab === "spatial" ? (
        <div className="editor-workspace">
          <EntityPalette />
          <div className="canvas-column">
            <div className="editor-toolbar">
              <span>Room canvas · meters</span>
              {roomIssues.length > 0 ? (
                <span className="room-warning">
                  {roomIssues.map((issue) => issue.code).join(" · ")}
                </span>
              ) : null}
              <div>
                <button disabled={pastCount === 0} type="button" onClick={undo}>
                  Undo
                </button>
                <button
                  disabled={futureCount === 0}
                  type="button"
                  onClick={redo}
                >
                  Redo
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
