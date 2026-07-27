import { describe, expect, it } from "vitest";
import { isWorkletToMainMessage } from "../../src/audio/protocol/messages";

describe("AudioWorklet protocol", () => {
  it("accepts a pong message", () => {
    expect(
      isWorkletToMainMessage({ type: "pong", requestId: "ping-0" }),
    ).toBe(true);
    expect(
      isWorkletToMainMessage({
        type: "rendered",
        requestId: "render-0",
      }),
    ).toBe(true);
  });

  it("rejects an unknown message", () => {
    expect(isWorkletToMainMessage({ type: "unknown" })).toBe(false);
  });
});
