import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import { stepNonPlayerBehaviors } from "../../../src/simulation/behavior/behaviors";

describe("non-player body behaviors", () => {
  it("keeps static bodies still", () => {
    const project = structuredClone(sampleProject);
    const stepped = stepNonPlayerBehaviors(project, null, 1 / 60, 1, 0);
    expect(stepped).toBe(project);
  });

  it("moves random and sound-reactive bodies deterministically", () => {
    const project = structuredClone(sampleProject);
    const body = project.bodies[0];
    expect(body).toBeDefined();
    if (body === undefined) {
      return;
    }
    body.behaviorMode = "random";
    const random = stepNonPlayerBehaviors(project, null, 0.1, 2, 0);
    expect(random.bodies[0]?.position).not.toEqual(body.position);

    const reactiveProject = structuredClone(project);
    const reactiveBody = reactiveProject.bodies[0];
    if (reactiveBody === undefined) {
      return;
    }
    reactiveBody.behaviorMode = "soundReactive";
    const quiet = stepNonPlayerBehaviors(
      reactiveProject,
      null,
      0.1,
      2,
      0,
    );
    const loud = stepNonPlayerBehaviors(
      reactiveProject,
      null,
      0.1,
      2,
      1,
    );
    expect(loud.bodies[0]?.position).not.toEqual(quiet.bodies[0]?.position);
  });
});
