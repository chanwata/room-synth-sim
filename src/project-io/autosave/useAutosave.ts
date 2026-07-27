import { useEffect, useRef } from "react";
import type { ProjectSnapshot } from "../../domain/project/project";
import {
  saveProject,
  saveRecoverySnapshot,
} from "../indexeddb/projectRepository";

const DEBOUNCE_MS = 1_500;
const MAX_WAIT_MS = 5_000;

export function useAutosave(
  project: ProjectSnapshot,
  onSaved: () => void,
): void {
  const pendingSinceRef = useRef<number | null>(null);

  useEffect(() => {
    const now = Date.now();
    pendingSinceRef.current ??= now;
    const elapsed = now - pendingSinceRef.current;
    const delay = Math.max(0, Math.min(DEBOUNCE_MS, MAX_WAIT_MS - elapsed));

    const timeoutId = window.setTimeout(() => {
      void Promise.all([saveProject(project), saveRecoverySnapshot(project)])
        .then(() => {
          pendingSinceRef.current = null;
          onSaved();
        })
        .catch(() => {
          // Manual save and recovery controls remain available.
        });
    }, delay);

    return () => window.clearTimeout(timeoutId);
  }, [onSaved, project]);
}
