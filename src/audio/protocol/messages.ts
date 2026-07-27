import type { CompiledSynthGraph } from "../compiler/compileGraph";

export type MainToWorkletMessage =
  | { type: "ping"; requestId: string }
  | { type: "render-check"; requestId: string }
  | { type: "emergency-stop" }
  | { type: "reset" }
  | {
      type: "spatial-state";
      leftGain: number;
      rightGain: number;
      leftDelaySeconds: number;
      rightDelaySeconds: number;
      leftLowpassCutoffHz: number;
      rightLowpassCutoffHz: number;
    }
  | { type: "configure-graph"; graph: CompiledSynthGraph }
  | {
      type: "set-node-parameter";
      nodeId: string;
      parameter: string;
      value: number | string | boolean;
      smoothingMs?: number;
    }
  | { type: "set-node-bypass"; nodeId: string; bypassed: boolean }
  | { type: "set-audio-file-data"; nodeId: string; samples: Float32Array }
  | { type: "set-history-influence"; audioLevel: number }
  | { type: "set-solo-node"; nodeId: string | null };

export type WorkletToMainMessage =
  | { type: "pong"; requestId: string }
  | { type: "rendered"; requestId: string }
  | { type: "state"; muted: boolean }
  | {
      type: "meter";
      peak: number;
      rms: number;
      cpuLoad: number;
      dropoutCount: number;
    }
  | {
      type: "fault";
      code: "NON_FINITE_SAMPLE" | "EXCESSIVE_SIGNAL";
      message: string;
    };

export function isWorkletToMainMessage(
  value: unknown,
): value is WorkletToMainMessage {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return false;
  }

  return (
    value.type === "pong" ||
    value.type === "rendered" ||
    value.type === "state" ||
    value.type === "meter" ||
    value.type === "fault"
  );
}
