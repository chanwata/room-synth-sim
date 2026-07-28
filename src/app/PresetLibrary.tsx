import { useMemo, useState } from "react";
import type {
  PresetCategory,
  ProjectPreset,
} from "../domain/project/presets";
import { projectPresets } from "../domain/project/presets";

interface PresetLibraryProps {
  onClose: () => void;
  onSelect: (preset: ProjectPreset) => void;
}

function PresetDiagram({ id }: Pick<ProjectPreset, "id">) {
  const hasSecondSource =
    id === "dual-drone" ||
    id === "four-corner-chord" ||
    id === "triangle-conversation" ||
    id === "pulse-orbit";
  const hasSecondOutput =
    id === "stereo" ||
    id === "noise-cloud" ||
    id === "cross-delay" ||
    id === "four-corner-chord" ||
    id === "triangle-conversation" ||
    id === "moving-constellation" ||
    id === "two-mic-cascade" ||
    id === "split-spectrum" ||
    id === "metallic-rain" ||
    id === "pulse-orbit" ||
    id === "performer-console";
  const hasRoomReturn =
    id === "microphone-feedback" ||
    id === "room-granulator" ||
    id === "two-mic-cascade";

  return (
    <div
      aria-hidden="true"
      className={`preset-diagram preset-diagram-${id}`}
    >
      <span className="diagram-source" />
      {hasSecondSource ? <span className="diagram-source second" /> : null}
      <i className="diagram-line" />
      <span className="diagram-process" />
      <i className="diagram-line" />
      <span className="diagram-output" />
      {hasSecondOutput ? <span className="diagram-output second" /> : null}
      {hasRoomReturn ? (
        <>
          <span className="diagram-microphone" />
          <i className="diagram-return" />
        </>
      ) : null}
    </div>
  );
}

type PresetCategoryFilter = "all" | PresetCategory;

const presetCategoryOptions: ReadonlyArray<{
  id: PresetCategoryFilter;
  label: string;
}> = [
  { id: "all", label: "すべて" },
  { id: "basic", label: "はじめて" },
  { id: "space", label: "空間" },
  { id: "texture", label: "質感" },
  { id: "rhythm", label: "リズム" },
  { id: "feedback", label: "マイク" },
  { id: "performance", label: "演奏" },
];

const presetCategoryLabels: Record<PresetCategory, string> = {
  basic: "はじめて",
  space: "空間",
  texture: "質感",
  rhythm: "リズム",
  feedback: "マイク",
  performance: "演奏",
};

export function PresetLibrary({
  onClose,
  onSelect,
}: PresetLibraryProps) {
  const [categoryFilter, setCategoryFilter] =
    useState<PresetCategoryFilter>("all");
  const visiblePresets = useMemo(
    () =>
      categoryFilter === "all"
        ? projectPresets
        : projectPresets.filter(
            (preset) => preset.category === categoryFilter,
          ),
    [categoryFilter],
  );

  const loadRandomPreset = () => {
    const selectedIndex = Math.floor(Math.random() * visiblePresets.length);
    const selectedPreset = visiblePresets[selectedIndex];
    if (selectedPreset !== undefined) {
      onSelect(selectedPreset);
    }
  };

  return (
    <section aria-label="セット例" className="preset-library">
      <header className="preset-library-header">
        <div>
          <p className="eyebrow">セット例から始める</p>
          <h2>やりたいことに近い構成を選んでください</h2>
          <p>
            すべて音源・加工・スピーカーまで接続済みです。現在の編集内容は退避されます。
          </p>
        </div>
        <button type="button" onClick={onClose}>
          閉じる
        </button>
      </header>
      <div className="preset-catalog-toolbar">
        <div
          aria-label="セット例の分類"
          className="preset-category-filters"
          role="group"
        >
          {presetCategoryOptions.map((category) => (
            <button
              aria-pressed={categoryFilter === category.id}
              key={category.id}
              type="button"
              onClick={() => setCategoryFilter(category.id)}
            >
              {category.label}
            </button>
          ))}
        </div>
        <div className="preset-discovery">
          <span>
            <strong>{visiblePresets.length}</strong> セット
          </span>
          <button type="button" onClick={loadRandomPreset}>
            おまかせで選ぶ
          </button>
        </div>
      </div>
      <div className="preset-grid">
        {visiblePresets.map((preset, index) => (
          <article className="preset-card" key={preset.id}>
            <div className="preset-card-heading">
              <span className="preset-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className={`preset-category preset-category-${preset.category}`}>
                {presetCategoryLabels[preset.category]}
              </span>
            </div>
            <div className="preset-tags">
              {preset.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <h3>{preset.title}</h3>
            <p>{preset.summary}</p>
            <span className="preset-ready">
              <span aria-hidden="true">✓</span>
              音づくり接続済み
            </span>
            <PresetDiagram id={preset.id} />
            <div className="preset-flow">
              <span>音の流れ</span>
              <strong>{preset.signalFlow}</strong>
            </div>
            <button
              className="preset-load-button"
              type="button"
              onClick={() => onSelect(preset)}
            >
              「{preset.title}」を読み込む
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
