import { useState } from "react";
import { isProjectSnapshot } from "../project-io/package/roomSynthPackage";
import { useAppStore } from "../store/appStore";

export function ProjectJsonEditor() {
  const project = useAppStore((state) => state.project);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );
  const [draft, setDraft] = useState(() => JSON.stringify(project, null, 2));
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    setDraft(JSON.stringify(useAppStore.getState().project, null, 2));
    setError(null);
  };
  const apply = () => {
    try {
      const parsed: unknown = JSON.parse(draft);
      if (!isProjectSnapshot(parsed)) {
        throw new Error("プロジェクトとして読み込めないJSONです。");
      }
      executeProjectCommand(() => parsed);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof SyntaxError
          ? "JSONの書き方に誤りがあります。"
          : caught instanceof Error
            ? caught.message
            : "JSONを読み込めませんでした。",
      );
    }
  };

  return (
    <details className="project-json-editor">
      <summary>開発者向け: プロジェクトJSON</summary>
      <textarea
        aria-label="Project JSON"
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <div>
        <button type="button" onClick={refresh}>
          最新の内容に戻す
        </button>
        <button type="button" onClick={apply}>
          JSONを反映
        </button>
      </div>
      {error === null ? null : <p className="validation-error">{error}</p>}
    </details>
  );
}
