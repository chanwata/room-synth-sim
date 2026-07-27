import { useEffect } from "react";
import { audioEngine } from "../../audio/facade/audioEngine";
import { captureHistoryFrame } from "../../simulation/history/historyEngine";
import { useAppStore } from "../../store/appStore";

const HISTORY_CAPTURE_INTERVAL_MS = 100;

export function useHistoryCapture(): void {
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const state = useAppStore.getState();
      const diagnostics = audioEngine.getDiagnostics();
      const history = captureHistoryFrame(
        state.project.history,
        state.project.bodies,
        state.project.speakers,
        {
          peak: diagnostics.peak,
          rms: diagnostics.rms,
          source: "monitor",
        },
      );
      state.updateRuntimeProject({ ...state.project, history });
    }, HISTORY_CAPTURE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);
}
