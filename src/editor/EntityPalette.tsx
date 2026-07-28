import { polygonBounds } from "../simulation/geometry/polygon";
import { addEntity } from "./commands/projectCommands";
import { useAppStore } from "../store/appStore";

export function EntityPalette() {
  const project = useAppStore((state) => state.project);
  const selected = useAppStore((state) => state.selected);
  const setSelected = useAppStore((state) => state.setSelected);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const monitorBodyId = useAppStore((state) => state.monitorBodyId);
  const setMonitorBodyId = useAppStore((state) => state.setMonitorBodyId);

  const addAtCenter = (
    kind: "speaker" | "microphone" | "body",
    role: "listener" | "performer" = "listener",
  ) => {
    const bounds = polygonBounds(project.room.polygon);
    const position =
      bounds === null
        ? { x: 0, y: 0 }
        : {
            x: bounds.minX + bounds.width / 2,
            y: bounds.minY + bounds.height / 2,
          };
    const result = addEntity(kind, position, role);
    executeProjectCommand(result.command);
    setSelected(result.selection);
  };

  return (
    <aside className="editor-panel palette-panel">
      <span aria-hidden="true" className="panel-index">
        OBJECT / 01
      </span>
      <p className="eyebrow">配置するもの</p>
      <p className="panel-help">
        追加した機器は音づくりにも自動接続されます。キャンバス上で移動できます。
      </p>
      <div className="palette-buttons">
        <button
          aria-label="+ スピーカー"
          className="add-speaker"
          type="button"
          onClick={() => addAtCenter("speaker")}
        >
          + スピーカー
        </button>
        <button
          aria-label="+ マイク"
          className="add-microphone"
          type="button"
          onClick={() => addAtCenter("microphone")}
        >
          + マイク
        </button>
        <button
          aria-label="+ リスナー"
          className="add-listener"
          type="button"
          onClick={() => addAtCenter("body", "listener")}
        >
          + リスナー
        </button>
        <button
          aria-label="+ 演奏者"
          className="add-performer"
          type="button"
          onClick={() => addAtCenter("body", "performer")}
        >
          + 演奏者
        </button>
      </div>

      <div className="entity-list" aria-label="配置済みのもの">
        {project.speakers.map((speaker) => (
          <button
            className={
              selected?.kind === "speaker" && selected.id === speaker.id
                ? "entity-row selected"
                : "entity-row"
            }
            key={speaker.id}
            type="button"
            onClick={() => setSelected({ kind: "speaker", id: speaker.id })}
          >
            <span className="entity-dot speaker-dot" />
            {speaker.name}
          </button>
        ))}
        {project.virtualMicrophones.map((microphone) => (
          <button
            className={
              selected?.kind === "microphone" &&
              selected.id === microphone.id
                ? "entity-row selected"
                : "entity-row"
            }
            key={microphone.id}
            type="button"
            onClick={() =>
              setSelected({ kind: "microphone", id: microphone.id })
            }
          >
            <span className="entity-dot microphone-dot" />
            {microphone.name}
          </button>
        ))}
        {project.bodies.map((body) => (
          <button
            className={
              selected?.kind === "body" && selected.id === body.id
                ? "entity-row selected"
                : "entity-row"
            }
            key={body.id}
            type="button"
            onClick={() => {
              setSelected({ kind: "body", id: body.id });
              setMonitorBodyId(body.id);
            }}
          >
            <span
              className={
                body.role === "performer"
                  ? "entity-dot body-dot performer-dot"
                  : "entity-dot body-dot listener-dot"
              }
            />
            {body.name}
            {monitorBodyId === body.id ? (
              <span className="monitor-badge">試聴中</span>
            ) : null}
          </button>
        ))}
      </div>
    </aside>
  );
}
