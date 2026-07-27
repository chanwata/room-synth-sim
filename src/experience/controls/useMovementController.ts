import { useEffect } from "react";
import { useAppStore } from "../../store/appStore";
import {
  moveBodyBy,
  moveBodyToward,
} from "../../simulation/movement/movement";
import { normalize, scale } from "../../simulation/geometry/vector";
import { stepNonPlayerBehaviors } from "../../simulation/behavior/behaviors";
import { audioEngine } from "../../audio/facade/audioEngine";

const MOVEMENT_SPEED_METERS_PER_SECOND = 1.8;

export function useMovementController(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const pressedKeys = new Set<string>();
    let animationFrameId = 0;
    let previousTime = performance.now();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
        pressedKeys.add(event.code);
        event.preventDefault();
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      pressedKeys.delete(event.code);
    };

    const step = (time: number) => {
      const deltaSeconds = Math.min(0.05, (time - previousTime) / 1_000);
      previousTime = time;

      const state = useAppStore.getState();
      const bodyId = state.monitorBodyId;
      if (bodyId !== null) {
        const horizontal =
          (pressedKeys.has("KeyD") ? 1 : 0) -
          (pressedKeys.has("KeyA") ? 1 : 0);
        const vertical =
          (pressedKeys.has("KeyS") ? 1 : 0) -
          (pressedKeys.has("KeyW") ? 1 : 0);
        const direction = normalize({ x: horizontal, y: vertical });

        if (direction !== null) {
          const result = moveBodyBy(
            state.project,
            bodyId,
            scale(
              direction,
              MOVEMENT_SPEED_METERS_PER_SECOND * deltaSeconds,
            ),
          );
          if (result.moved) {
            state.updateRuntimeProject(result.project);
          }
          state.setMovementTarget(null);
        } else if (state.movementTarget !== null) {
          const result = moveBodyToward(
            state.project,
            bodyId,
            state.movementTarget,
            MOVEMENT_SPEED_METERS_PER_SECOND * deltaSeconds,
          );
          if (result.moved) {
            state.updateRuntimeProject(result.project);
          } else {
            state.setMovementTarget(null);
          }
        }
      }

      const latestState = useAppStore.getState();
      const behaviorProject = stepNonPlayerBehaviors(
        latestState.project,
        bodyId,
        deltaSeconds,
        time / 1_000,
        audioEngine.getDiagnostics().rms,
      );
      if (behaviorProject !== latestState.project) {
        latestState.updateRuntimeProject(behaviorProject);
      }

      animationFrameId = requestAnimationFrame(step);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    animationFrameId = requestAnimationFrame(step);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      cancelAnimationFrame(animationFrameId);
    };
  }, [enabled]);
}
