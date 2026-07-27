import type { ProjectPreset } from "../domain/project/presets";
import { projectPresets } from "../domain/project/presets";

interface PresetLibraryProps {
  onClose: () => void;
  onSelect: (preset: ProjectPreset) => void;
}

function PresetDiagram({ id }: Pick<ProjectPreset, "id">) {
  return (
    <div
      aria-hidden="true"
      className={`preset-diagram preset-diagram-${id}`}
    >
      <span className="diagram-source" />
      <i className="diagram-line" />
      <span className="diagram-process" />
      <i className="diagram-line" />
      <span className="diagram-output" />
      {id === "stereo" ? <span className="diagram-output second" /> : null}
      {id === "microphone-feedback" ? (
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
            現在の編集内容は退避され、「復元」ボタンで戻せます。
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
