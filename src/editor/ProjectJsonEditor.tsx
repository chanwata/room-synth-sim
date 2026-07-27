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
        throw new Error("JSON does not match ProjectSnapshot schema.");
      }
      executeProjectCommand(() => parsed);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Invalid project JSON.",
      );
    }
  };

  return (
    <details className="project-json-editor">
      <summary>Project JSON editor</summary>
      <textarea
        aria-label="Project JSON"
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <div>
        <button type="button" onClick={refresh}>
          Refresh JSON
        </button>
        <button type="button" onClick={apply}>
          Apply JSON
        </button>
      </div>
      {error === null ? null : <p className="validation-error">{error}</p>}
    </details>
  );
}
