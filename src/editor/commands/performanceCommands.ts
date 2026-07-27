import type {
  ParameterMapping,
  PerformanceControl,
  PerformanceControlType,
} from "../../domain/performance/performance";
import type { ProjectCommand } from "./projectCommands";
import { controlTypeLabels } from "../../app/localization";

function defaultControl(type: PerformanceControlType): PerformanceControl {
  return {
    id: `control-${globalThis.crypto.randomUUID()}`,
    type,
    label: `新しい${controlTypeLabels[type]}`,
    value: type === "toggle" || type === "trigger" ? 0 : 0.5,
    secondaryValue: type === "xy" ? 0.5 : undefined,
  };
}

export function addPerformanceControl(
  type: PerformanceControlType,
): { command: ProjectCommand; controlId: string } {
  const control = defaultControl(type);
  return {
    controlId: control.id,
    command: (project) => ({
      ...project,
      performanceLayout: {
        ...project.performanceLayout,
        controls: [...project.performanceLayout.controls, control],
      },
    }),
  };
}

export function updatePerformanceControl(
  controlId: string,
  update: Partial<
    Pick<
      PerformanceControl,
      | "label"
      | "value"
      | "secondaryValue"
      | "mapping"
      | "secondaryMapping"
    >
  >,
): ProjectCommand {
  return (project) => ({
    ...project,
    performanceLayout: {
      ...project.performanceLayout,
      controls: project.performanceLayout.controls.map((control) =>
        control.id === controlId ? { ...control, ...update } : control,
      ),
    },
  });
}

export function deletePerformanceControl(
  controlId: string,
): ProjectCommand {
  return (project) => ({
    ...project,
    performanceLayout: {
      ...project.performanceLayout,
      controls: project.performanceLayout.controls.filter(
        (control) => control.id !== controlId,
      ),
    },
  });
}

export function createDefaultMapping(
  nodeId: string,
  parameter: string,
): ParameterMapping {
  return {
    nodeId,
    parameter,
    minimum: 0,
    maximum: 1,
    curve: "linear",
    smoothingMs: 50,
  };
}
