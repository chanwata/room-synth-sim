import { useEffect, useMemo } from "react";
import { audioEngine } from "../../audio/facade/audioEngine";
import {
  aggregateStereoPaths,
  solveListenerPaths,
} from "../../simulation/acoustics/pathSolver";
import { useAppStore } from "../../store/appStore";
import { resolveHistoryInfluence } from "../../simulation/history/historyEngine";

export function useSpatialAudio() {
  const project = useAppStore((state) => state.project);
  const monitorBodyId = useAppStore((state) => state.monitorBodyId);

  const paths = useMemo(
    () =>
      monitorBodyId === null
        ? []
        : solveListenerPaths(project, monitorBodyId),
    [monitorBodyId, project],
  );
  const history = project.history;
  const influence = useMemo(
    () =>
      resolveHistoryInfluence(history, history.inspectionTimeSec),
    [history],
  );
  const spatialState = useMemo(() => {
    const base = aggregateStereoPaths(paths);
    const gainMultiplier = Math.max(0, 1 + influence.speakerGainBias);
    return {
      ...base,
      leftGain: base.leftGain * gainMultiplier,
      rightGain: base.rightGain * gainMultiplier,
    };
  }, [influence.speakerGainBias, paths]);

  useEffect(() => {
    audioEngine.updateSpatialState(spatialState);
    audioEngine.setHistoryInfluence(influence.audio);
  }, [influence.audio, spatialState]);

  return { paths, spatialState, influence };
}
