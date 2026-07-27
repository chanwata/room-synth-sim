import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import {
  appendPerformerGesture,
  branchHistorySession,
  captureHistoryFrame,
  createHistoryMixSource,
  effectiveHistoryStrength,
  resolveHistoryInfluence,
  transformHistoryValue,
} from "../../../src/simulation/history/historyEngine";

function projectFixture() {
  return structuredClone(sampleProject);
}

describe("four-layer history capture", () => {
  it("captures spatial and body history at a caller-controlled 10 Hz", () => {
    const project = projectFixture();
    const session = project.history.sessions[0];
    expect(session).toBeDefined();
    if (session === undefined) {
      return;
    }
    let history = project.history;

    for (let index = 1; index <= 10; index += 1) {
      history = captureHistoryFrame(
        history,
        project.bodies,
        project.speakers,
        { peak: 0.1, rms: 0.05, source: "monitor" },
        session.startedAtEpochMs + index * 100,
      );
    }

    const captured = history.sessions[0];
    expect(captured?.layers.audio).toHaveLength(10);
    expect(captured?.layers.spatial).toHaveLength(10);
    expect(captured?.layers.bodies).toHaveLength(10);
    expect(captured?.layers.performer).toHaveLength(0);
    expect(captured?.layers.bodies.at(-1)?.timeSec).toBeCloseTo(1);
  });

  it("separates dwell from sustained facing attention", () => {
    const project = projectFixture();
    const session = project.history.sessions[0];
    const body = project.bodies[0];
    const speaker = project.speakers[0];
    expect(session).toBeDefined();
    expect(body).toBeDefined();
    expect(speaker).toBeDefined();
    if (session === undefined || body === undefined || speaker === undefined) {
      return;
    }
    body.position = { x: 2, y: 3 };
    body.orientationRad = 0;
    speaker.position = { x: 4, y: 3 };

    let history = project.history;
    for (let index = 1; index <= 20; index += 1) {
      history = captureHistoryFrame(
        history,
        project.bodies,
        project.speakers,
        { peak: 0, rms: 0, source: "monitor" },
        session.startedAtEpochMs + index * 100,
      );
    }

    const frame = history.sessions[0]?.layers.spatial.at(-1)?.bodies[0];
    expect(frame?.dwellSeconds).toBeCloseTo(1.9);
    expect(frame?.facingDurationSeconds).toBeCloseTo(2);
    expect(frame?.facingAttention).toBeCloseTo(1);
  });

  it("records performer events only in the performer layer", () => {
    const project = projectFixture();
    const event = {
      id: "gesture-1",
      timestampMs: Date.now(),
      performerId: "performer-1",
      controlId: "control-1",
      phase: "change" as const,
      value: 0.5,
      changeRatePerSecond: 1,
    };
    const history = appendPerformerGesture(project.history, event);
    const layers = history.sessions[0]?.layers;

    expect(layers?.performer).toEqual([event]);
    expect(layers?.audio).toHaveLength(0);
    expect(layers?.spatial).toHaveLength(0);
    expect(layers?.bodies).toHaveLength(0);
  });
});

describe("history sessions", () => {
  it("branches from the past without rewinding or mutating the source", () => {
    const project = projectFixture();
    const source = project.history.sessions[0];
    expect(source).toBeDefined();
    if (source === undefined) {
      return;
    }
    let history = project.history;
    for (let index = 1; index <= 10; index += 1) {
      history = captureHistoryFrame(
        history,
        project.bodies,
        project.speakers,
        { peak: 0, rms: 0, source: "monitor" },
        source.startedAtEpochMs + index * 100,
      );
    }

    const sourceBeforeBranch = structuredClone(history.sessions[0]);
    const branched = branchHistorySession(
      history,
      source.id,
      0.5,
      source.startedAtEpochMs + 2_000,
    );
    const branch = branched.sessions.at(-1);

    expect(branched.sessions[0]).toEqual(sourceBeforeBranch);
    expect(branch?.parentSessionId).toBe(source.id);
    expect(branch?.branchPointSec).toBe(0.5);
    expect(branch?.layers.bodies).toHaveLength(5);
    expect(branched.currentSessionId).toBe(branch?.id);
  });
});

describe("history decay, transforms, and mixing", () => {
  it("decays histories that remain unused", () => {
    expect(effectiveHistoryStrength(1, 0, 0.2)).toBe(1);
    expect(effectiveHistoryStrength(1, 10, 0.2)).toBeCloseTo(Math.exp(-2));
  });

  it("applies partial forgetting and deterministic gain drift", () => {
    const transformed = transformHistoryValue(
      1,
      {
        timingJitter: 0,
        spectralShift: 0,
        spatialRemap: 0,
        gainDrift: 0,
        partialForgetting: 0.25,
      },
      1,
    );
    expect(transformed).toBe(0.75);
  });

  it("mixes each layer with an independent weight", () => {
    const project = projectFixture();
    const session = project.history.sessions[0];
    expect(session).toBeDefined();
    if (session === undefined) {
      return;
    }
    let history = captureHistoryFrame(
      project.history,
      project.bodies,
      project.speakers,
      { peak: 0.2, rms: 0.1, source: "monitor" },
      session.startedAtEpochMs + 100,
    );
    history = {
      ...history,
      decayRate: 0,
      mixSources: [
        { ...createHistoryMixSource(session.id, "audio"), weight: 0.8 },
        { ...createHistoryMixSource(session.id, "spatial"), weight: 0.3 },
      ],
    };

    const influence = resolveHistoryInfluence(history, 1);
    expect(influence.audio).toBeCloseTo(0.8);
    expect(influence.spatial).toBeCloseTo(0.3);
    expect(influence.performer).toBe(0);
    expect(influence.bodies).toBe(0);
    expect(influence.speakerGainBias).toBeCloseTo(0.19);
  });
});
