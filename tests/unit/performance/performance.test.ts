import { describe, expect, it } from "vitest";
import {
  mapControlValue,
  type ParameterMapping,
} from "../../../src/domain/performance/performance";
import {
  addPerformanceControl,
  updatePerformanceControl,
} from "../../../src/editor/commands/performanceCommands";
import { sampleProject } from "../../../src/domain/project/project";

const mapping: ParameterMapping = {
  nodeId: "node",
  parameter: "gain",
  minimum: 10,
  maximum: 20,
  curve: "linear",
  smoothingMs: 50,
};

describe("performance parameter mapping", () => {
  it("maps and clamps linear values", () => {
    expect(mapControlValue(0.25, mapping)).toBe(12.5);
    expect(mapControlValue(-1, mapping)).toBe(10);
    expect(mapControlValue(2, mapping)).toBe(20);
  });

  it("supports an exponential response curve", () => {
    expect(
      mapControlValue(0.5, { ...mapping, curve: "exponential" }),
    ).toBe(12.5);
  });
});

describe("performance layout commands", () => {
  it("adds and updates an XY control", () => {
    const project = structuredClone(sampleProject);
    const added = addPerformanceControl("xy");
    const withControl = added.command(project);
    const updated = updatePerformanceControl(added.controlId, {
      label: "Position",
      value: 0.2,
      secondaryValue: 0.8,
    })(withControl);

    expect(updated.performanceLayout.controls.at(-1)).toEqual(
      expect.objectContaining({
        type: "xy",
        label: "Position",
        value: 0.2,
        secondaryValue: 0.8,
      }),
    );
  });
});
