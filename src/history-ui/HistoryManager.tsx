import { useMemo, useState } from "react";
import type { HistoryLayerName } from "../domain/history/history";
import {
  addHistoryMixSource,
  branchFromHistory,
  deleteSession,
  duplicateSession,
  removeHistoryMixSource,
  setHistoryInspectionTime,
  updateHistoryMixSource,
} from "../editor/commands/historyCommands";
import {
  compareHistorySessions,
  resolveHistoryInfluence,
} from "../simulation/history/historyEngine";
import { useAppStore } from "../store/appStore";
import { historyLayerLabels } from "../app/localization";

const layerNames: HistoryLayerName[] = [
  "audio",
  "spatial",
  "performer",
  "bodies",
];

function sessionDuration(
  session: ReturnType<typeof useAppStore.getState>["project"]["history"]["sessions"][number],
): number {
  return Math.max(
    session.layers.audio.at(-1)?.timeSec ?? 0,
    session.layers.spatial.at(-1)?.timeSec ?? 0,
    session.layers.bodies.at(-1)?.timeSec ?? 0,
  );
}

export function HistoryManager() {
  const project = useAppStore((state) => state.project);
  const history = project.history;
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const [selectedSessionId, setSelectedSessionId] = useState(
    history.currentSessionId,
  );
  const [mixSessionId, setMixSessionId] = useState(
    history.sessions[0]?.id ?? "",
  );
  const [mixLayer, setMixLayer] = useState<HistoryLayerName>("spatial");
  const [compareSessionId, setCompareSessionId] = useState<string>("");
  const selectedSession =
    history.sessions.find((session) => session.id === selectedSessionId) ??
    history.sessions[0];
  const duration =
    selectedSession === undefined ? 0 : sessionDuration(selectedSession);
  const influence = useMemo(
    () =>
      resolveHistoryInfluence(history, history.inspectionTimeSec),
    [history],
  );
  const compared = history.sessions.find(
    (session) => session.id === compareSessionId,
  );
  const comparison =
    selectedSession === undefined || compared === undefined
      ? null
      : compareHistorySessions(selectedSession, compared);

  return (
    <section className="history-workspace">
      <aside className="session-list">
        <p className="eyebrow">記録セッション</p>
        {history.sessions.map((session) => (
          <button
            className={
              selectedSession?.id === session.id
                ? "session-card selected"
                : "session-card"
            }
            key={session.id}
            type="button"
            onClick={() => setSelectedSessionId(session.id)}
          >
            <strong>{session.name}</strong>
            <span>
              {session.id === history.currentSessionId ? "記録中 · " : ""}
              {sessionDuration(session).toFixed(1)} s
            </span>
            {session.parentSessionId === undefined ? null : (
              <small>
                分岐元: {session.parentSessionId.slice(0, 12)}…
              </small>
            )}
          </button>
        ))}
      </aside>

      <div className="history-timeline">
        {selectedSession === undefined ? null : (
          <>
            <header>
              <div>
                <p className="eyebrow">記録を止めずに過去を確認</p>
                <h3>{selectedSession.name}</h3>
              </div>
              <output>{history.inspectionTimeSec.toFixed(1)} s</output>
            </header>
            <input
              aria-label="確認する時刻"
              max={Math.max(0.1, duration)}
              min="0"
              step="0.1"
              type="range"
              value={Math.min(history.inspectionTimeSec, duration)}
              onChange={(event) =>
                executeProjectCommand(
                  setHistoryInspectionTime(
                    Number(event.currentTarget.value),
                  ),
                )
              }
            />
            <div className="history-layer-counts">
              <div>
                <strong>{selectedSession.layers.audio.length}</strong>
                <span>音声</span>
              </div>
              <div>
                <strong>{selectedSession.layers.spatial.length}</strong>
                <span>空間・移動</span>
              </div>
              <div>
                <strong>{selectedSession.layers.performer.length}</strong>
                <span>演奏操作</span>
              </div>
              <div>
                <strong>{selectedSession.layers.bodies.length}</strong>
                <span>人の状態</span>
              </div>
            </div>
            <div className="history-actions">
              <button
                type="button"
                onClick={() => {
                  executeProjectCommand(
                    branchFromHistory(
                      selectedSession.id,
                      history.inspectionTimeSec,
                    ),
                  );
                  setSelectedSessionId(
                    useAppStore.getState().project.history.currentSessionId,
                  );
                }}
              >
                この時点から分岐
              </button>
              <button
                type="button"
                onClick={() =>
                  executeProjectCommand(duplicateSession(selectedSession.id))
                }
              >
                複製
              </button>
              <button
                className="danger-text"
                disabled={selectedSession.id === history.currentSessionId}
                type="button"
                onClick={() => {
                  executeProjectCommand(deleteSession(selectedSession.id));
                  setSelectedSessionId(history.currentSessionId);
                }}
              >
                削除
              </button>
            </div>

            <div className="session-compare">
              <label>
                比較するセッション
                <select
                  value={compareSessionId}
                  onChange={(event) =>
                    setCompareSessionId(event.currentTarget.value)
                  }
                >
                  <option value="">選択してください</option>
                  {history.sessions
                    .filter((session) => session.id !== selectedSession.id)
                    .map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.name}
                      </option>
                    ))}
                </select>
              </label>
              {comparison === null ? null : (
                <code>{JSON.stringify(comparison)}</code>
              )}
            </div>
          </>
        )}
      </div>

      <aside className="history-mixer">
        <p className="eyebrow">過去の記録を今に混ぜる</p>
        <p className="panel-help">
          セッションと記録の種類を選び、現在の音や動きに影響させます。
        </p>
        <div className="mix-source-add">
          <select
            aria-label="混ぜるセッション"
            value={mixSessionId}
            onChange={(event) => setMixSessionId(event.currentTarget.value)}
          >
            {history.sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </select>
          <select
            aria-label="混ぜる記録の種類"
            value={mixLayer}
            onChange={(event) =>
              setMixLayer(event.currentTarget.value as HistoryLayerName)
            }
          >
            {layerNames.map((layer) => (
              <option key={layer} value={layer}>
                {historyLayerLabels[layer]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              executeProjectCommand(
                addHistoryMixSource(mixSessionId, mixLayer),
              )
            }
          >
            記録を追加
          </button>
        </div>

        <div className="mix-sources">
          {history.mixSources.map((source) => (
            <article key={source.id}>
              <header>
                <strong>{historyLayerLabels[source.layer]}</strong>
                <button
                  aria-label={`${historyLayerLabels[source.layer]}の影響を削除`}
                  type="button"
                  onClick={() =>
                    executeProjectCommand(removeHistoryMixSource(source.id))
                  }
                >
                  ×
                </button>
              </header>
              <label>
                影響の強さ {source.weight.toFixed(2)}
                <input
                  max="2"
                  min="-1"
                  step="0.01"
                  type="range"
                  value={source.weight}
                  onChange={(event) =>
                    executeProjectCommand(
                      updateHistoryMixSource(source.id, {
                        weight: Number(event.currentTarget.value),
                      }),
                    )
                  }
                />
              </label>
              <label>
                記録の薄れ
                <input
                  max="1"
                  min="0"
                  step="0.01"
                  type="range"
                  value={source.transform.partialForgetting}
                  onChange={(event) =>
                    executeProjectCommand(
                      updateHistoryMixSource(source.id, {
                        transform: {
                          partialForgetting: Number(event.currentTarget.value),
                        },
                      }),
                    )
                  }
                />
              </label>
              <label>
                音量の揺らぎ
                <input
                  max="1"
                  min="0"
                  step="0.01"
                  type="range"
                  value={source.transform.gainDrift}
                  onChange={(event) =>
                    executeProjectCommand(
                      updateHistoryMixSource(source.id, {
                        transform: {
                          gainDrift: Number(event.currentTarget.value),
                        },
                      }),
                    )
                  }
                />
              </label>
            </article>
          ))}
        </div>

        <dl className="influence-readout">
          <div>
            <dt>音声</dt>
            <dd>{influence.audio.toFixed(3)}</dd>
          </div>
          <div>
            <dt>空間・移動</dt>
            <dd>{influence.spatial.toFixed(3)}</dd>
          </div>
          <div>
            <dt>演奏操作</dt>
            <dd>{influence.performer.toFixed(3)}</dd>
          </div>
          <div>
            <dt>人の状態</dt>
            <dd>{influence.bodies.toFixed(3)}</dd>
          </div>
        </dl>
      </aside>
    </section>
  );
}
