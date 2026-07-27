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

  if (selected === null) {
    return (
      <aside className="editor-panel inspector-panel">
        <p className="eyebrow">Inspector</p>
        <p className="muted-copy">Select an entity, wall, or room vertex.</p>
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
      <aside className="editor-panel inspector-panel">
        <p className="eyebrow">Wall</p>
        <label>
          Material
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
            <dt>Transmission</dt>
            <dd>{wall.transmissionGain.toFixed(2)}</dd>
          </div>
          <div>
            <dt>Low-pass</dt>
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
      <aside className="editor-panel inspector-panel">
        <p className="eyebrow">Room vertex {selected.index + 1}</p>
        <div className="field-grid">
          <label>
            X (m)
            <input
              aria-label="Vertex X"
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
              aria-label="Vertex Y"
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
            Add vertex after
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
            Delete vertex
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
    <aside className="editor-panel inspector-panel">
      <p className="eyebrow">{selected.kind}</p>
      <label>
        Name
        <input
          aria-label="Entity name"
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
          Behavior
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
            <option value="static">Static</option>
            <option value="path">Path Follow</option>
            <option value="random">Random Walk</option>
            <option value="soundReactive">Sound Reactive</option>
          </select>
        </label>
      ) : null}
      <div className="field-grid">
        <label>
          X (m)
          <input
            aria-label="Entity X"
            type="number"
            step="0.1"
            value={entity.position.x}
            onChange={(event) => setCoordinate("x", event.currentTarget.value)}
          />
        </label>
        <label>
          Y (m)
          <input
            aria-label="Entity Y"
            type="number"
            step="0.1"
            value={entity.position.y}
            onChange={(event) => setCoordinate("y", event.currentTarget.value)}
          />
        </label>
      </div>
      <label>
        Orientation (deg)
        <input
          aria-label="Entity orientation"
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
          Duplicate
        </button>
        <button
          className="danger-text"
          type="button"
          onClick={() => {
            executeProjectCommand(deleteEntity(selected));
            setSelected(null);
          }}
        >
          Delete
        </button>
      </div>
    </aside>
  );
}
