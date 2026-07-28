import type { ProjectPreset } from "../domain/project/presets";
import { projectPresets } from "../domain/project/presets";

interface PresetLibraryProps {
  onClose: () => void;
  onSelect: (preset: ProjectPreset) => void;
}

function PresetDiagram({ id }: Pick<ProjectPreset, "id">) {
  const hasSecondSource = id === "dual-drone";
  const hasSecondOutput =
    id === "stereo" || id === "noise-cloud" || id === "cross-delay";
  const hasRoomReturn =
    id === "microphone-feedback" || id === "room-granulator";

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

export function PresetLibrary({
  onClose,
  onSelect,
}: PresetLibraryProps) {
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
      <div className="preset-grid">
        {projectPresets.map((preset, index) => (
          <article className="preset-card" key={preset.id}>
            <span className="preset-index">
              {String(index + 1).padStart(2, "0")}
            </span>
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
