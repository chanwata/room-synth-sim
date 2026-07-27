import { describe, expect, it } from "vitest";
import { sampleProject } from "../../src/domain/project/project";
import { solveListenerPaths } from "../../src/simulation/acoustics/pathSolver";

describe("16 / 16 / 16 load target", () => {
  it("solves all speaker-to-ear paths without a blocking spike", () => {
    const project = structuredClone(sampleProject);
    const speakerTemplate = project.speakers[0];
    const microphoneTemplate = project.virtualMicrophones[0];
    const bodyTemplate = project.bodies[0];
    expect(speakerTemplate).toBeDefined();
    expect(microphoneTemplate).toBeDefined();
    expect(bodyTemplate).toBeDefined();
    if (
      speakerTemplate === undefined ||
      microphoneTemplate === undefined ||
      bodyTemplate === undefined
    ) {
      return;
    }

    project.speakers = Array.from({ length: 16 }, (_unused, index) => ({
      ...structuredClone(speakerTemplate),
      id: `speaker-${index}`,
      position: {
        x: 0.5 + (index % 4) * 2,
        y: 0.5 + Math.floor(index / 4) * 1.6,
      },
      directivity: { type: "omni" as const },
    }));
    project.virtualMicrophones = Array.from(
      { length: 16 },
      (_unused, index) => ({
        ...structuredClone(microphoneTemplate),
        id: `microphone-${index}`,
        position: {
          x: 1 + (index % 4) * 1.8,
          y: 0.8 + Math.floor(index / 4) * 1.5,
        },
      }),
    );
    project.bodies = Array.from({ length: 16 }, (_unused, index) => ({
      ...structuredClone(bodyTemplate),
      id: `body-${index}`,
      position: {
        x: 0.7 + (index % 8) * 0.9,
        y: index < 8 ? 2.4 : 4.5,
      },
    }));

    const startedAt = performance.now();
    const paths = project.bodies.flatMap((body) =>
      solveListenerPaths(project, body.id),
    );
    const elapsedMs = performance.now() - startedAt;

    expect(project.speakers).toHaveLength(16);
    expect(project.virtualMicrophones).toHaveLength(16);
    expect(project.bodies).toHaveLength(16);
    expect(paths).toHaveLength(16 * 16 * 2);
    expect(paths.every((path) => Number.isFinite(path.gain))).toBe(true);
    expect(elapsedMs).toBeLessThan(2_000);
  });
});
