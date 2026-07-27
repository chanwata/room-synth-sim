import { useMemo, useState } from "react";
import { audioEngine } from "../audio/facade/audioEngine";
import type {
  ParameterMapping,
  PerformanceControl,
  PerformanceControlType,
} from "../domain/performance/performance";
import { mapControlValue } from "../domain/performance/performance";
import {
  addPerformanceControl,
  createDefaultMapping,
  deletePerformanceControl,
  updatePerformanceControl,
} from "../editor/commands/performanceCommands";
import { useAppStore } from "../store/appStore";
import {
  controlTypeLabels,
  graphNodeLabels,
  mappingCurveLabels,
  parameterLabel,
} from "../app/localization";

const controlTypes: PerformanceControlType[] = [
  "knob",
  "fader",
  "xy",
  "toggle",
  "trigger",
];

function PerformanceControlView({
  control,
  performerId,
  selected,
  onSelect,
}: {
  control: PerformanceControl;
  performerId: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const project = useAppStore((state) => state.project);
  const updateRuntimeProject = useAppStore(
    (state) => state.updateRuntimeProject,
  );
  const recordGesture = useAppStore((state) => state.recordGesture);

  const applyValue = (
    value: number,
    secondaryValue = control.secondaryValue,
    phase: "change" | "trigger" = "change",
  ) => {
    const command = updatePerformanceControl(control.id, {
      value,
      secondaryValue,
    });
    updateRuntimeProject(command(project));

    if (control.mapping !== undefined) {
      audioEngine.setNodeParameter(
        control.mapping.nodeId,
        control.mapping.parameter,
        mapControlValue(value, control.mapping),
        control.mapping.smoothingMs,
      );
    }
    if (
      control.secondaryMapping !== undefined &&
      secondaryValue !== undefined
    ) {
      audioEngine.setNodeParameter(
        control.secondaryMapping.nodeId,
        control.secondaryMapping.parameter,
        mapControlValue(secondaryValue, control.secondaryMapping),
        control.secondaryMapping.smoothingMs,
      );
    }
    recordGesture({
      timestampMs: Date.now(),
      performerId,
      controlId: control.id,
      phase,
      value,
      secondaryValue,
    });
  };

  return (
    <article
      className={
        selected ? "performance-control selected" : "performance-control"
      }
      onClick={onSelect}
    >
      <header>
        <span>{control.label}</span>
        <small>{controlTypeLabels[control.type]}</small>
      </header>
      {control.type === "knob" || control.type === "fader" ? (
        <input
          aria-label={control.label}
          className={control.type}
          max="1"
          min="0"
          step="0.001"
          type="range"
          value={control.value}
          onChange={(event) => applyValue(Number(event.currentTarget.value))}
        />
      ) : null}
      {control.type === "xy" ? (
        <div className="xy-control">
          <label>
            X
            <input
              aria-label={`${control.label} X`}
              max="1"
              min="0"
              step="0.001"
              type="range"
              value={control.value}
              onChange={(event) => applyValue(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            Y
            <input
              aria-label={`${control.label} Y`}
              max="1"
              min="0"
              step="0.001"
              type="range"
              value={control.secondaryValue ?? 0.5}
              onChange={(event) =>
                applyValue(control.value, Number(event.currentTarget.value))
              }
            />
          </label>
        </div>
      ) : null}
      {control.type === "toggle" ? (
        <button
          aria-pressed={control.value >= 0.5}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            applyValue(control.value >= 0.5 ? 0 : 1);
          }}
        >
          {control.value >= 0.5 ? "オン" : "オフ"}
        </button>
      ) : null}
      {control.type === "trigger" ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            applyValue(1, undefined, "trigger");
            window.setTimeout(() => applyValue(0, undefined, "change"), 80);
          }}
        >
          実行
        </button>
      ) : null}
      <output>{control.value.toFixed(3)}</output>
    </article>
  );
}

function MappingEditor({
  title,
  mapping,
  onChange,
}: {
  title: string;
  mapping: ParameterMapping | undefined;
  onChange: (mapping: ParameterMapping | undefined) => void;
}) {
  const graph = useAppStore((state) => state.project.synthGraph);
  const numericTargets = useMemo(
    () =>
      graph.nodes.flatMap((node) =>
        Object.entries(node.params)
          .filter((entry): entry is [string, number] => typeof entry[1] === "number")
          .map(([parameter]) => ({
            key: `${node.id}:${parameter}`,
            nodeId: node.id,
            parameter,
            label: `${graphNodeLabels[node.type]} · ${parameterLabel(parameter)}`,
          })),
      ),
    [graph.nodes],
  );

  return (
    <fieldset className="mapping-editor">
      <legend>{title}</legend>
      <label>
        動かす値
        <select
          value={
            mapping === undefined
              ? ""
              : `${mapping.nodeId}:${mapping.parameter}`
          }
          onChange={(event) => {
            const target = numericTargets.find(
              (candidate) => candidate.key === event.currentTarget.value,
            );
            onChange(
              target === undefined
                ? undefined
                : createDefaultMapping(target.nodeId, target.parameter),
            );
          }}
        >
          <option value="">未接続</option>
          {numericTargets.map((target) => (
            <option key={target.key} value={target.key}>
              {target.label}
            </option>
          ))}
        </select>
      </label>
      {mapping === undefined ? null : (
        <>
          <div className="field-grid">
            <label>
              最小
              <input
                type="number"
                value={mapping.minimum}
                onChange={(event) =>
                  onChange({
                    ...mapping,
                    minimum: Number(event.currentTarget.value),
                  })
                }
              />
            </label>
            <label>
              最大
              <input
                type="number"
                value={mapping.maximum}
                onChange={(event) =>
                  onChange({
                    ...mapping,
                    maximum: Number(event.currentTarget.value),
                  })
                }
              />
            </label>
          </div>
          <label>
            変化のカーブ
            <select
              value={mapping.curve}
              onChange={(event) =>
                onChange({
                  ...mapping,
                  curve: event.currentTarget.value as "linear" | "exponential",
                })
              }
            >
              {Object.entries(mappingCurveLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            なめらかさ (ms)
            <input
              min="0"
              type="number"
              value={mapping.smoothingMs}
              onChange={(event) =>
                onChange({
                  ...mapping,
                  smoothingMs: Math.max(0, Number(event.currentTarget.value)),
                })
              }
            />
          </label>
        </>
      )}
    </fieldset>
  );
}

export function PerformanceBuilder({ embedded = false }: { embedded?: boolean }) {
  const layout = useAppStore((state) => state.project.performanceLayout);
  const bodies = useAppStore((state) => state.project.bodies);
  const monitorBodyId = useAppStore((state) => state.monitorBodyId);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const [selectedControlId, setSelectedControlId] = useState<string | null>(
    layout.controls[0]?.id ?? null,
  );
  const [newControlType, setNewControlType] =
    useState<PerformanceControlType>("knob");
  const performer =
    bodies.find(
      (body) => body.id === monitorBodyId && body.role === "performer",
    ) ?? bodies.find((body) => body.role === "performer");
  const performerId = performer?.id ?? monitorBodyId ?? "unassigned-performer";
  const selected = layout.controls.find(
    (control) => control.id === selectedControlId,
  );

  return (
    <section
      className={embedded ? "performance-builder embedded" : "performance-builder"}
    >
      {!embedded ? (
        <div className="performance-toolbar">
          <select
            aria-label="追加する演奏コントロール"
            value={newControlType}
            onChange={(event) =>
              setNewControlType(
                event.currentTarget.value as PerformanceControlType,
              )
            }
          >
            {controlTypes.map((type) => (
              <option key={type} value={type}>
                {controlTypeLabels[type]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const result = addPerformanceControl(newControlType);
              executeProjectCommand(result.command);
              setSelectedControlId(result.controlId);
            }}
          >
            コントロールを追加
          </button>
          <span>
            演奏者: {performer?.name ?? "空間画面で演奏者を追加してください"}
          </span>
        </div>
      ) : null}

      <div className="performance-surface">
        {layout.controls.map((control) => (
          <PerformanceControlView
            control={control}
            key={control.id}
            performerId={performerId}
            selected={!embedded && selectedControlId === control.id}
            onSelect={() => setSelectedControlId(control.id)}
          />
        ))}
      </div>

      {!embedded && selected !== undefined ? (
        <aside className="performance-inspector">
          <p className="eyebrow">コントロールの設定</p>
          <label>
            表示名
            <input
              aria-label="表示名"
              value={selected.label}
              onChange={(event) =>
                executeProjectCommand(
                  updatePerformanceControl(selected.id, {
                    label: event.currentTarget.value,
                  }),
                )
              }
            />
          </label>
          <MappingEditor
            mapping={selected.mapping}
            title={selected.type === "xy" ? "X方向の接続" : "値の接続"}
            onChange={(mapping) =>
              executeProjectCommand(
                updatePerformanceControl(selected.id, { mapping }),
              )
            }
          />
          {selected.type === "xy" ? (
            <MappingEditor
              mapping={selected.secondaryMapping}
              title="Y方向の接続"
              onChange={(secondaryMapping) =>
                executeProjectCommand(
                  updatePerformanceControl(selected.id, { secondaryMapping }),
                )
              }
            />
          ) : null}
          <button
            className="danger-text"
            type="button"
            onClick={() => {
              executeProjectCommand(deletePerformanceControl(selected.id));
              setSelectedControlId(null);
            }}
          >
            コントロールを削除
          </button>
        </aside>
      ) : null}
    </section>
  );
}
