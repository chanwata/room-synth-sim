import {
  deleteRoomVertex,
  deleteEntity,
  duplicateEntity,
  insertRoomVertexAfter,
  setEntityName,
  setEntityOrientation,
  setEntityPosition,
  setBodyBehavior,
  setRoomVertex,
  setWallMaterial,
} from "./commands/projectCommands";
import { useAppStore } from "../store/appStore";
import {
  behaviorLabels,
  entityKindLabels,
} from "../app/localization";

function finiteNumber(value: string): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function Inspector() {
  const project = useAppStore((state) => state.project);
  const selected = useAppStore((state) => state.selected);
  const setSelected = useAppStore((state) => state.setSelected);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const setEditorTab = useAppStore((state) => state.setEditorTab);

  if (selected === null) {
    return (
      <aside className="editor-panel inspector-panel inspector-empty">
        <p className="eyebrow">設定</p>
        <p className="muted-copy">
          キャンバス上のスピーカー、人、壁、または部屋の角を選んでください。
        </p>
      </aside>
    );
  }

  if (selected.kind === "wall") {
    const wall = project.room.walls.find(
      (candidate) => candidate.id === selected.id,
    );
    if (wall === undefined) {
      return null;
    }
    return (
      <aside className="editor-panel inspector-panel inspector-active">
        <button
          aria-label="設定を閉じる"
          className="inspector-close"
          type="button"
          onClick={() => setSelected(null)}
        >
          閉じる
        </button>
        <p className="eyebrow">壁の設定</p>
        <label>
          材質
          <select
            value={wall.materialId}
            onChange={(event) =>
              executeProjectCommand(
                setWallMaterial(wall.id, event.currentTarget.value),
              )
            }
          >
            {project.materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name}
              </option>
            ))}
          </select>
        </label>
        <dl className="property-readout">
          <div>
            <dt>音の通りやすさ</dt>
            <dd>{wall.transmissionGain.toFixed(2)}</dd>
          </div>
          <div>
            <dt>高音の通り方</dt>
            <dd>{wall.lowpassCutoffHz} Hz</dd>
          </div>
        </dl>
      </aside>
    );
  }

  if (selected.kind === "room-vertex") {
    const vertex = project.room.polygon[selected.index];
    if (vertex === undefined) {
      return null;
    }
    return (
      <aside className="editor-panel inspector-panel inspector-active">
        <button
          aria-label="設定を閉じる"
          className="inspector-close"
          type="button"
          onClick={() => setSelected(null)}
        >
          閉じる
        </button>
        <p className="eyebrow">部屋の角 {selected.index + 1}</p>
        <div className="field-grid">
          <label>
            X (m)
            <input
              aria-label="部屋の角のX座標"
              type="number"
              step="0.1"
              value={vertex.x}
              onChange={(event) => {
                const x = finiteNumber(event.currentTarget.value);
                if (x !== null) {
                  executeProjectCommand(
                    setRoomVertex(selected.index, { ...vertex, x }),
                  );
                }
              }}
            />
          </label>
          <label>
            Y (m)
            <input
              aria-label="部屋の角のY座標"
              type="number"
              step="0.1"
              value={vertex.y}
              onChange={(event) => {
                const y = finiteNumber(event.currentTarget.value);
                if (y !== null) {
                  executeProjectCommand(
                    setRoomVertex(selected.index, { ...vertex, y }),
                  );
                }
              }}
            />
          </label>
        </div>
        <div className="inspector-actions">
          <button
            type="button"
            onClick={() => {
              executeProjectCommand(insertRoomVertexAfter(selected.index));
              setSelected({ kind: "room-vertex", index: selected.index + 1 });
            }}
          >
            次に角を追加
          </button>
          <button
            className="danger-text"
            disabled={project.room.polygon.length <= 3}
            type="button"
            onClick={() => {
              executeProjectCommand(deleteRoomVertex(selected.index));
              setSelected(null);
            }}
          >
            この角を削除
          </button>
        </div>
      </aside>
    );
  }

  const entity =
    selected.kind === "speaker"
      ? project.speakers.find((candidate) => candidate.id === selected.id)
      : selected.kind === "microphone"
        ? project.virtualMicrophones.find(
            (candidate) => candidate.id === selected.id,
          )
        : project.bodies.find((candidate) => candidate.id === selected.id);

  if (entity === undefined) {
    return null;
  }

  const boundIoNode =
    selected.kind === "speaker"
      ? project.synthGraph.nodes.find(
          (node) =>
            node.type === "SpeakerOutput" &&
            node.params.speakerId === selected.id,
        )
      : selected.kind === "microphone"
        ? project.synthGraph.nodes.find(
            (node) =>
              node.type === "VirtualMicrophone" &&
              node.params.microphoneId === selected.id,
          )
        : undefined;
  const ioConnected =
    boundIoNode !== undefined &&
    project.synthGraph.edges.some((edge) =>
      selected.kind === "speaker"
        ? edge.targetNodeId === boundIoNode.id
        : edge.sourceNodeId === boundIoNode.id,
    );

  const setCoordinate = (axis: "x" | "y", value: string) => {
    const number = finiteNumber(value);
    if (number !== null) {
      executeProjectCommand(
        setEntityPosition(selected, {
          ...entity.position,
          [axis]: number,
        }),
      );
    }
  };

  const duplicate = () => {
    const result = duplicateEntity(selected);
    if (result !== null) {
      executeProjectCommand(result.command);
      setSelected(result.selection);
    }
  };

  return (
    <aside className="editor-panel inspector-panel inspector-active">
      <button
        aria-label="設定を閉じる"
        className="inspector-close"
        type="button"
        onClick={() => setSelected(null)}
      >
        閉じる
      </button>
      <p className="eyebrow">{entityKindLabels[selected.kind]}</p>
      <label>
        名前
        <input
          aria-label="名前"
          value={entity.name}
          onChange={(event) =>
            executeProjectCommand(
              setEntityName(selected, event.currentTarget.value),
            )
          }
        />
      </label>
      {selected.kind === "body" && "behaviorMode" in entity ? (
        <label>
          動き方
          <select
            value={entity.behaviorMode}
            onChange={(event) =>
              executeProjectCommand(
                setBodyBehavior(
                  selected.id,
                  event.currentTarget.value as
                    | "static"
                    | "path"
                    | "random"
                    | "soundReactive",
                ),
              )
            }
          >
            {Object.entries(behaviorLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {selected.kind === "speaker" || selected.kind === "microphone" ? (
        <section className="entity-io-status">
          <div>
            <span
              className={
                ioConnected
                  ? "io-status connected"
                  : "io-status needs-connection"
              }
            >
              {ioConnected ? "接続済み" : "あと1本"}
            </span>
            <strong>
              {selected.kind === "speaker"
                ? "シンセから部屋へ"
                : "部屋からシンセへ"}
            </strong>
          </div>
          <p>
            {ioConnected
              ? selected.kind === "speaker"
                ? "シンセの出力が、このスピーカーにつながっています。"
                : "このマイクの入力が、シンセの加工につながっています。"
              : boundIoNode === undefined
                ? "対応する入出力ノードを音の流れ画面で作ってください。"
                : selected.kind === "speaker"
                  ? "出力ノードは用意済みです。音源から線をつないでください。"
                  : "入力ノードは用意済みです。加工へ線をつないでください。"}
          </p>
          <button type="button" onClick={() => setEditorTab("graph")}>
            {ioConnected ? "音づくりで確認" : "音づくりで接続する"}
          </button>
        </section>
      ) : null}
      <div className="field-grid">
        <label>
          X (m)
          <input
            aria-label="X座標"
            type="number"
            step="0.1"
            value={entity.position.x}
            onChange={(event) => setCoordinate("x", event.currentTarget.value)}
          />
        </label>
        <label>
          Y (m)
          <input
            aria-label="Y座標"
            type="number"
            step="0.1"
            value={entity.position.y}
            onChange={(event) => setCoordinate("y", event.currentTarget.value)}
          />
        </label>
      </div>
      <label>
        向き（度）
        <input
          aria-label="向き"
          type="number"
          step="1"
          value={Math.round((entity.orientationRad * 180) / Math.PI)}
          onChange={(event) => {
            const degrees = finiteNumber(event.currentTarget.value);
            if (degrees !== null) {
              executeProjectCommand(
                setEntityOrientation(selected, (degrees * Math.PI) / 180),
              );
            }
          }}
        />
      </label>
      <div className="inspector-actions">
        <button type="button" onClick={duplicate}>
          複製
        </button>
        <button
          className="danger-text"
          type="button"
          onClick={() => {
            executeProjectCommand(deleteEntity(selected));
            setSelected(null);
          }}
        >
          削除
        </button>
      </div>
    </aside>
  );
}
