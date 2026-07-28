import { useEffect } from "react";
import type { AcousticPath } from "../simulation/acoustics/pathSolver";
import { SpatialCanvas } from "../editor/canvas/SpatialCanvas";
import {
  analysisLayerLabels,
  useAppStore,
  type AnalysisLayer,
} from "../store/appStore";
import { useMovementController } from "./controls/useMovementController";
import { PerformanceBuilder } from "../performance-ui/PerformanceBuilder";
import { bodyRoleLabels } from "../app/localization";

const analysisLayerOrder = Object.keys(
  analysisLayerLabels,
) as AnalysisLayer[];

interface SpatialWorkspaceProps {
  paths: readonly AcousticPath[];
  compact?: boolean;
}

export function SpatialWorkspace({
  paths,
  compact = false,
}: SpatialWorkspaceProps) {
  const project = useAppStore((state) => state.project);
  const monitorBodyId = useAppStore((state) => state.monitorBodyId);
  const setMonitorBodyId = useAppStore((state) => state.setMonitorBodyId);
  const presentationMode = useAppStore((state) => state.presentationMode);
  const setPresentationMode = useAppStore(
    (state) => state.setPresentationMode,
  );
  const analysisLayers = useAppStore((state) => state.analysisLayers);
  const toggleAnalysisLayer = useAppStore(
    (state) => state.toggleAnalysisLayer,
  );
  useMovementController(true);

  useEffect(() => {
    const cycleMonitor = (event: KeyboardEvent) => {
      if (event.code !== "KeyM" || project.bodies.length === 0) {
        return;
      }
      const currentIndex = project.bodies.findIndex(
        (body) => body.id === monitorBodyId,
      );
      const nextBody =
        project.bodies[(currentIndex + 1) % project.bodies.length];
      if (nextBody !== undefined) {
        setMonitorBodyId(nextBody.id);
      }
    };
    window.addEventListener("keydown", cycleMonitor);
    return () => window.removeEventListener("keydown", cycleMonitor);
  }, [monitorBodyId, project.bodies, setMonitorBodyId]);

  const visiblePaths = paths.filter((path) => path.listenerId === monitorBodyId);
  const monitoredBody = project.bodies.find(
    (body) => body.id === monitorBodyId,
  );

  return (
    <section
      className={
        presentationMode === "listening"
          ? "experience-workspace listening"
          : "experience-workspace analysis"
      }
    >
      <div className="experience-toolbar">
        <div className="segmented-control" aria-label="表示モード">
          <button
            aria-pressed={presentationMode === "listening"}
            type="button"
            onClick={() => setPresentationMode("listening")}
          >
            シンプル
          </button>
          <button
            aria-pressed={presentationMode === "analysis"}
            type="button"
            onClick={() => setPresentationMode("analysis")}
          >
            分析を表示
          </button>
        </div>
        <label>
          試聴する人
          <select
            value={monitorBodyId ?? ""}
            onChange={(event) => setMonitorBodyId(event.currentTarget.value)}
          >
            {project.bodies.map((body) => (
              <option key={body.id} value={body.id}>
                {body.name} · {bodyRoleLabels[body.role]}
              </option>
            ))}
          </select>
        </label>
        <span className="movement-help">
          移動: WASDキー／部屋をクリック · 向き: マウス · 試聴切替: Mキー
        </span>
        <span className="movement-help-mobile">
          部屋をタップして移動 · 人をドラッグして向きを変更
        </span>
      </div>

      <SpatialCanvas
        analysisLayers={analysisLayers}
        compact={compact}
        interactiveMode="experience"
        paths={visiblePaths}
        showTechnicalLayers={presentationMode === "analysis"}
      />

      {monitoredBody?.role === "performer" ? (
        <div className="experience-performance">
          <PerformanceBuilder embedded />
        </div>
      ) : null}

      {presentationMode === "analysis" ? (
        <aside className="analysis-drawer">
          <p className="eyebrow">表示する分析</p>
          <p className="panel-help">
            音がどう届くかを重ねて表示します。
          </p>
          <div className="layer-toggles">
            {analysisLayerOrder.map((layer) => (
              <label key={layer}>
                <input
                  checked={analysisLayers[layer]}
                  type="checkbox"
                  onChange={() => toggleAnalysisLayer(layer)}
                />
                {analysisLayerLabels[layer]}
              </label>
            ))}
          </div>
          <div className="path-readout" aria-label="音が届く経路の詳細">
            {visiblePaths.map((path) => (
              <div key={path.id}>
                <strong>
                  {path.ear === "left" ? "左耳" : "右耳"} ·{" "}
                  {path.distanceMeters.toFixed(2)} m
                </strong>
                <span>
                  {(path.delaySeconds * 1_000).toFixed(1)} ms · 音量{" "}
                  {path.gain.toFixed(3)} · LPF{" "}
                  {Math.round(path.lowpassCutoffHz)} Hz
                </span>
              </div>
            ))}
          </div>
        </aside>
      ) : null}
    </section>
  );
}
