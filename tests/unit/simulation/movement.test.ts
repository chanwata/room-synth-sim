import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import {
  moveBodyBy,
  moveBodyToward,
  orientBodyToward,
} from "../../../src/simulation/movement/movement";

function projectFixture() {
  return structuredClone(sampleProject);
}

describe("body movement", () => {
  it("moves a body inside the room", () => {
    const project = projectFixture();
    const body = project.bodies[0];
    expect(body).toBeDefined();
    if (body === undefined) {
      return;
    }

    const result = moveBodyBy(project, body.id, { x: 0.5, y: 0 });
    expect(result.moved).toBe(true);
    expect(result.collided).toBe(false);
    expect(result.project.bodies[0]?.position.x).toBe(body.position.x + 0.5);
  });

  it("stops at a room wall", () => {
    const project = projectFixture();
    const body = project.bodies[0];
    expect(body).toBeDefined();
    if (body === undefined) {
      return;
    }

    const result = moveBodyBy(project, body.id, { x: 10, y: 0 });
    expect(result.moved).toBe(false);
    expect(result.collided).toBe(true);
  });

  it("stops when another body occupies the destination", () => {
    const project = projectFixture();
    const body = project.bodies[0];
    expect(body).toBeDefined();
    if (body === undefined) {
      return;
    }
    project.bodies.push({
      ...structuredClone(body),
      id: "blocking-body",
      position: { x: body.position.x + 0.5, y: body.position.y },
    });

    const result = moveBodyToward(
      project,
      body.id,
      { x: body.position.x + 1, y: body.position.y },
      0.3,
    );
    expect(result.moved).toBe(false);
    expect(result.collided).toBe(true);
  });

  it("orients clockwise toward a pointer location", () => {
    const project = projectFixture();
    const body = project.bodies[0];
    expect(body).toBeDefined();
    if (body === undefined) {
      return;
    }

    const oriented = orientBodyToward(project, body.id, {
      x: body.position.x,
      y: body.position.y + 1,
    });
    expect(oriented.bodies[0]?.orientationRad).toBeCloseTo(Math.PI / 2);
  });
});
