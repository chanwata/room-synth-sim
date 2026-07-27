import type { Id } from "../shared/types";

export type PerformanceControlType =
  | "knob"
  | "fader"
  | "xy"
  | "toggle"
  | "trigger";
export type MappingCurve = "linear" | "exponential";

export interface ParameterMapping {
  nodeId: Id;
  parameter: string;
  minimum: number;
  maximum: number;
  curve: MappingCurve;
  smoothingMs: number;
}

export interface PerformanceControl {
  id: Id;
  type: PerformanceControlType;
  label: string;
  value: number;
  secondaryValue?: number;
  mapping?: ParameterMapping;
  secondaryMapping?: ParameterMapping;
}

export interface PerformanceLayout {
  version: 1;
  controls: PerformanceControl[];
}

export interface PerformerGestureEvent {
  id: Id;
  timestampMs: number;
  performerId: Id;
  controlId: Id;
  phase: "change" | "trigger";
  value: number;
  secondaryValue?: number;
  changeRatePerSecond: number;
}

export function createDefaultPerformanceLayout(): PerformanceLayout {
  return {
    version: 1,
    controls: [
      {
        id: "control-frequency",
        type: "knob",
        label: "Tone",
        value: 0.35,
        mapping: {
          nodeId: "oscillator-1",
          parameter: "frequencyHz",
          minimum: 80,
          maximum: 880,
          curve: "exponential",
          smoothingMs: 80,
        },
      },
      {
        id: "control-gain",
        type: "fader",
        label: "Level",
        value: 0.7,
        mapping: {
          nodeId: "gain-1",
          parameter: "gain",
          minimum: 0,
          maximum: 1,
          curve: "linear",
          smoothingMs: 40,
        },
      },
    ],
  };
}

export function mapControlValue(
  normalizedValue: number,
  mapping: ParameterMapping,
): number {
  const clamped = Math.max(0, Math.min(1, normalizedValue));
  const curved =
    mapping.curve === "exponential" ? clamped * clamped : clamped;
  return mapping.minimum + (mapping.maximum - mapping.minimum) * curved;
}
