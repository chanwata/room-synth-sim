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
        <p className="eyebrow">Sessions</p>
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
              {session.id === history.currentSessionId ? "LIVE · " : ""}
              {sessionDuration(session).toFixed(1)} s
            </span>
            {session.parentSessionId === undefined ? null : (
              <small>branch of {session.parentSessionId.slice(0, 12)}…</small>
            )}
          </button>
        ))}
      </aside>

      <div className="history-timeline">
        {selectedSession === undefined ? null : (
          <>
            <header>
              <div>
                <p className="eyebrow">Inspect, never rewind live</p>
                <h3>{selectedSession.name}</h3>
              </div>
              <output>{history.inspectionTimeSec.toFixed(1)} s</output>
            </header>
            <input
              aria-label="History inspection time"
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
                <span>Audio</span>
              </div>
              <div>
                <strong>{selectedSession.layers.spatial.length}</strong>
                <span>Spatial</span>
              </div>
              <div>
                <strong>{selectedSession.layers.performer.length}</strong>
                <span>Performer</span>
              </div>
              <div>
                <strong>{selectedSession.layers.bodies.length}</strong>
                <span>Body</span>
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
                Branch from here
              </button>
              <button
                type="button"
                onClick={() =>
                  executeProjectCommand(duplicateSession(selectedSession.id))
                }
              >
                Duplicate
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
                Delete
              </button>
            </div>

            <div className="session-compare">
              <label>
                Compare with
                <select
                  value={compareSessionId}
                  onChange={(event) =>
                    setCompareSessionId(event.currentTarget.value)
                  }
                >
                  <option value="">Choose session</option>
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
        <p className="eyebrow">History influence mixer</p>
        <div className="mix-source-add">
          <select
            aria-label="Mix source session"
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
            aria-label="Mix source layer"
            value={mixLayer}
            onChange={(event) =>
              setMixLayer(event.currentTarget.value as HistoryLayerName)
            }
          >
            {layerNames.map((layer) => (
              <option key={layer}>{layer}</option>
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
            Add layer
          </button>
        </div>

        <div className="mix-sources">
          {history.mixSources.map((source) => (
            <article key={source.id}>
              <header>
                <strong>{source.layer}</strong>
                <button
                  aria-label={`Remove ${source.layer} mix source`}
                  type="button"
                  onClick={() =>
                    executeProjectCommand(removeHistoryMixSource(source.id))
                  }
                >
                  ×
                </button>
              </header>
              <label>
                Weight {source.weight.toFixed(2)}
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
                Partial forgetting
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
                Gain drift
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
            <dt>Audio</dt>
            <dd>{influence.audio.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Spatial</dt>
            <dd>{influence.spatial.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Performer</dt>
            <dd>{influence.performer.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Body</dt>
            <dd>{influence.bodies.toFixed(3)}</dd>
          </div>
        </dl>
      </aside>
    </section>
  );
}
