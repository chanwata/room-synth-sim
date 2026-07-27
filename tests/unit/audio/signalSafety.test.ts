import { describe, expect, it } from "vitest";
import {
  hardLimitSample,
  signalIsExcessive,
  signalIsNonFinite,
} from "../../../src/audio/safety/signalSafety";

describe("audio signal safety", () => {
  it("detects NaN and Infinity", () => {
    expect(signalIsNonFinite(Number.NaN)).toBe(true);
    expect(signalIsNonFinite(Number.POSITIVE_INFINITY)).toBe(true);
    expect(signalIsNonFinite(0.5)).toBe(false);
  });

  it("detects excessive paths before the master limiter", () => {
    expect(signalIsExcessive(4.01)).toBe(true);
    expect(signalIsExcessive(-4.01)).toBe(true);
    expect(signalIsExcessive(4)).toBe(false);
  });

  it("hard-limits the final output", () => {
    expect(hardLimitSample(2)).toBe(0.98);
    expect(hardLimitSample(-2)).toBe(-0.98);
    expect(hardLimitSample(0.25)).toBe(0.25);
  });
});
