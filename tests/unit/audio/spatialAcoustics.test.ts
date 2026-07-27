import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import { directivityGain } from "../../../src/simulation/acoustics/directivity";
import {
  aggregateStereoPaths,
  solveListenerPaths,
} from "../../../src/simulation/acoustics/pathSolver";

function projectFixture() {
  return structuredClone(sampleProject);
}

describe("speaker directivity", () => {
  it("attenuates the rear of a cardioid source", () => {
    const directivity = { type: "cardioid", rearAttenuationDb: -12 } as const;
    expect(directivityGain(directivity, 0)).toBeCloseTo(1);
    expect(directivityGain(directivity, Math.PI)).toBeCloseTo(
      10 ** (-12 / 20),
    );
  });
});

describe("spatial acoustic paths", () => {
  it("derives propagation delay from distance divided by 343 m/s", () => {
    const project = projectFixture();
    const speaker = project.speakers[0];
    const listener = project.bodies[0];
    expect(speaker).toBeDefined();
    expect(listener).toBeDefined();
    if (speaker === undefined || listener === undefined) {
      return;
    }
    speaker.position = { x: 1, y: 3 };
    speaker.directivity = { type: "omni" };
    speaker.delayMs = 0;
    listener.position = { x: 4.43, y: 3 };
    listener.orientationRad = 0;
    listener.earOffset = 0;

    const path = solveListenerPaths(project, listener.id)[0];
    expect(path?.distanceMeters).toBeCloseTo(3.43);
    expect(path?.delaySeconds).toBeCloseTo(0.01);
    expect(path?.gain).toBeCloseTo(speaker.maxGain / 3.43);
  });

  it("applies wall transmission and low-pass values", () => {
    const project = projectFixture();
    const listener = project.bodies[0];
    const speaker = project.speakers[0];
    expect(listener).toBeDefined();
    expect(speaker).toBeDefined();
    if (listener === undefined || speaker === undefined) {
      return;
    }
    speaker.position = { x: 2, y: 3 };
    speaker.directivity = { type: "omni" };
    listener.position = { x: 6, y: 3 };
    listener.earOffset = 0;
    project.room.walls.push({
      id: "internal-curtain",
      start: { x: 4, y: 1 },
      end: { x: 4, y: 5 },
      materialId: "material-curtain",
      transmissionGain: 0.15,
      lowpassCutoffHz: 1_200,
      enabled: true,
    });

    const path = solveListenerPaths(project, listener.id)[0];
    expect(path?.crossedWallIds).toContain("internal-curtain");
    expect(path?.lowpassCutoffHz).toBe(1_200);
    expect(path?.gain).toBeCloseTo((speaker.maxGain / 4) * 0.15);
  });

  it("applies body and head occlusion independently to both ears", () => {
    const project = projectFixture();
    const listener = project.bodies[0];
    const speaker = project.speakers[0];
    expect(listener).toBeDefined();
    expect(speaker).toBeDefined();
    if (listener === undefined || speaker === undefined) {
      return;
    }
    speaker.position = { x: 4, y: 1 };
    speaker.directivity = { type: "omni" };
    listener.position = { x: 4, y: 5 };
    listener.orientationRad = 0;
    project.bodies.push({
      ...structuredClone(listener),
      id: "occluder",
      position: { x: 4, y: 3 },
      earOffset: 0,
    });

    const paths = solveListenerPaths(project, listener.id);
    const left = paths.find((path) => path.ear === "left");
    const right = paths.find((path) => path.ear === "right");
    expect(left?.occludingBodyIds).toContain("occluder");
    expect(right?.occludingBodyIds).toContain("occluder");
    expect(left?.headShadowed).toBe(false);
    expect(right?.headShadowed).toBe(true);
    expect((left?.gain ?? 0) > (right?.gain ?? 0)).toBe(true);
  });

  it("aggregates independent ear paths for the AudioWorklet", () => {
    const project = projectFixture();
    const listener = project.bodies[0];
    expect(listener).toBeDefined();
    if (listener === undefined) {
      return;
    }
    const state = aggregateStereoPaths(
      solveListenerPaths(project, listener.id),
    );

    expect(state.leftGain).toBeGreaterThan(0);
    expect(state.rightGain).toBeGreaterThan(0);
    expect(state.leftDelaySeconds).toBeGreaterThan(0);
    expect(state.rightLowpassCutoffHz).toBeGreaterThan(0);
  });
});
