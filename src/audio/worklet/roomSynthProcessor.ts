import type {
  MainToWorkletMessage,
  WorkletToMainMessage,
} from "../protocol/messages";
import { RealtimeGraphRuntime } from "./graphRuntime";
import {
  hardLimitSample,
  signalIsExcessive,
  signalIsNonFinite,
} from "../safety/signalSafety";

declare const sampleRate: number;

declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  abstract process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean;
}

declare function registerProcessor(
  name: string,
  processorCtor: new () => AudioWorkletProcessor,
): void;

const MAX_DELAY_SECONDS = 4;
const PARAMETER_SMOOTHING =
  1 - Math.exp(-1 / (sampleRate * 0.15));

class RoomSynthProcessor extends AudioWorkletProcessor {
  private muted = true;
  private readonly graphRuntime = new RealtimeGraphRuntime(sampleRate);
  private readonly delayBuffer = new Float32Array(
    Math.ceil(sampleRate * MAX_DELAY_SECONDS) + 128,
  );
  private delayWriteIndex = 0;
  private leftGain = 0;
  private rightGain = 0;
  private targetLeftGain = 0;
  private targetRightGain = 0;
  private leftDelaySamples = 0;
  private rightDelaySamples = 0;
  private leftLowpassCoefficient = 1;
  private rightLowpassCoefficient = 1;
  private leftFilterState = 0;
  private rightFilterState = 0;
  private faultLatched = false;
  private meterBlockCounter = 0;
  private dropoutCount = 0;
  private historyAudioLevel = 0;
  private readonly pendingRenderChecks: string[] = [];

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<MainToWorkletMessage>) => {
      const message = event.data;

      if (message.type === "ping") {
        this.send({ type: "pong", requestId: message.requestId });
        return;
      }

      if (message.type === "render-check") {
        this.pendingRenderChecks.push(message.requestId);
        return;
      }

      if (message.type === "emergency-stop") {
        this.muted = true;
        this.send({ type: "state", muted: true });
        return;
      }

      if (message.type === "reset") {
        this.muted = false;
        this.faultLatched = false;
        this.send({ type: "state", muted: false });
        return;
      }

      if (message.type === "spatial-state") {
        this.targetLeftGain = this.safeGain(message.leftGain);
        this.targetRightGain = this.safeGain(message.rightGain);
        this.leftDelaySamples = this.safeDelay(message.leftDelaySeconds);
        this.rightDelaySamples = this.safeDelay(message.rightDelaySeconds);
        this.leftLowpassCoefficient = this.lowpassCoefficient(
          message.leftLowpassCutoffHz,
        );
        this.rightLowpassCoefficient = this.lowpassCoefficient(
          message.rightLowpassCutoffHz,
        );
        return;
      }

      if (message.type === "configure-graph") {
        this.graphRuntime.configure(message.graph);
        return;
      }
      if (message.type === "set-node-parameter") {
        this.graphRuntime.setNodeParameter(
          message.nodeId,
          message.parameter,
          message.value,
          message.smoothingMs,
        );
        return;
      }
      if (message.type === "set-node-bypass") {
        this.graphRuntime.setNodeBypass(message.nodeId, message.bypassed);
        return;
      }
      if (message.type === "set-audio-file-data") {
        this.graphRuntime.setAudioFileData(message.nodeId, message.samples);
        return;
      }
      if (message.type === "set-history-influence") {
        this.historyAudioLevel = Number.isFinite(message.audioLevel)
          ? Math.max(-2, Math.min(2, message.audioLevel))
          : 0;
        return;
      }
      if (message.type === "set-solo-node") {
        this.graphRuntime.setSoloNode(message.nodeId);
      }
    };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const output = outputs[0];

    if (output === undefined) {
      return true;
    }

    let blockPeak = 0;
    let blockSquareSum = 0;
    const blockLength = output[0]?.length ?? 0;
    for (let sampleIndex = 0; sampleIndex < blockLength; sampleIndex += 1) {
      const inputSample = input?.[0]?.[sampleIndex] ?? 0;
      const microphoneReadIndex =
        (this.delayWriteIndex -
          Math.max(
            1,
            Math.round((this.leftDelaySamples + this.rightDelaySamples) / 2),
          ) +
          this.delayBuffer.length) %
        this.delayBuffer.length;
      const virtualMicrophoneSample =
        this.delayBuffer[microphoneReadIndex] ?? 0;
      const graphSpeakerSample = this.graphRuntime.processSample(
        sampleIndex,
        virtualMicrophoneSample,
        virtualMicrophoneSample * this.historyAudioLevel,
      );
      const sourceSample = inputSample + graphSpeakerSample;
      if (signalIsNonFinite(sourceSample)) {
        this.delayBuffer[this.delayWriteIndex] = 0;
        this.muted = true;
        this.reportFault(
          "NON_FINITE_SAMPLE",
          `Non-finite source sample detected at ${sampleRate} Hz.`,
        );
      } else if (signalIsExcessive(sourceSample)) {
        this.delayBuffer[this.delayWriteIndex] = 0;
        this.muted = true;
        this.reportFault(
          "EXCESSIVE_SIGNAL",
          "Excessive source level stopped the active path.",
        );
      } else {
        this.delayBuffer[this.delayWriteIndex] = sourceSample;
      }
      this.leftGain +=
        (this.targetLeftGain - this.leftGain) * PARAMETER_SMOOTHING;
      this.rightGain +=
        (this.targetRightGain - this.rightGain) * PARAMETER_SMOOTHING;

      for (
        let channelIndex = 0;
        channelIndex < output.length;
        channelIndex += 1
      ) {
        const outputChannel = output[channelIndex];
        if (outputChannel === undefined) {
          continue;
        }

        const isLeft = channelIndex === 0;
        const delaySamples = isLeft
          ? this.leftDelaySamples
          : this.rightDelaySamples;
        const gain = isLeft ? this.leftGain : this.rightGain;
        const readIndex =
          (this.delayWriteIndex - delaySamples + this.delayBuffer.length) %
          this.delayBuffer.length;
        const delayedSample = this.delayBuffer[readIndex] ?? 0;
        if (isLeft) {
          this.leftFilterState +=
            this.leftLowpassCoefficient *
            (delayedSample - this.leftFilterState);
        } else {
          this.rightFilterState +=
            this.rightLowpassCoefficient *
            (delayedSample - this.rightFilterState);
        }
        const filteredSample = isLeft
          ? this.leftFilterState
          : this.rightFilterState;
        const renderedSample = this.muted ? 0 : filteredSample * gain;
        const absoluteSample = Math.abs(renderedSample);
        blockPeak = Math.max(blockPeak, absoluteSample);
        blockSquareSum += renderedSample * renderedSample;

        if (signalIsNonFinite(renderedSample)) {
          outputChannel[sampleIndex] = 0;
          this.muted = true;
          this.reportFault(
            "NON_FINITE_SAMPLE",
            `Non-finite sample detected at ${sampleRate} Hz.`,
          );
        } else if (signalIsExcessive(renderedSample)) {
          outputChannel[sampleIndex] = 0;
          this.muted = true;
          this.reportFault(
            "EXCESSIVE_SIGNAL",
            "Excessive signal level stopped the active path.",
          );
        } else {
          outputChannel[sampleIndex] = hardLimitSample(renderedSample);
        }
      }

      this.delayWriteIndex =
        (this.delayWriteIndex + 1) % this.delayBuffer.length;
    }

    for (const requestId of this.pendingRenderChecks.splice(0)) {
      this.send({ type: "rendered", requestId });
    }

    // AudioWorkletGlobalScope does not expose the Performance API. Keep the
    // existing diagnostic field stable until render-capacity data is available
    // from a supported main-thread API.
    const cpuLoad = 0;
    this.meterBlockCounter += 1;
    if (this.meterBlockCounter >= 15) {
      this.meterBlockCounter = 0;
      this.send({
        type: "meter",
        peak: blockPeak,
        rms:
          blockLength === 0
            ? 0
            : Math.sqrt(blockSquareSum / (blockLength * output.length)),
        cpuLoad,
        dropoutCount: this.dropoutCount,
      });
    }

    return true;
  }

  private safeGain(value: number): number {
    if (!Number.isFinite(value)) {
      this.muted = true;
      this.reportFault("NON_FINITE_SAMPLE", "Invalid spatial gain received.");
      return 0;
    }
    return Math.max(0, Math.min(2, value));
  }

  private safeDelay(seconds: number): number {
    if (!Number.isFinite(seconds)) {
      this.muted = true;
      this.reportFault("NON_FINITE_SAMPLE", "Invalid spatial delay received.");
      return 0;
    }
    return Math.round(
      Math.max(0, Math.min(MAX_DELAY_SECONDS, seconds)) * sampleRate,
    );
  }

  private lowpassCoefficient(cutoffHz: number): number {
    if (!Number.isFinite(cutoffHz)) {
      this.muted = true;
      this.reportFault("NON_FINITE_SAMPLE", "Invalid low-pass value received.");
      return 1;
    }
    const safeCutoff = Math.max(20, Math.min(sampleRate * 0.45, cutoffHz));
    return 1 - Math.exp((-2 * Math.PI * safeCutoff) / sampleRate);
  }

  private reportFault(
    code: "NON_FINITE_SAMPLE" | "EXCESSIVE_SIGNAL",
    message: string,
  ): void {
    if (this.faultLatched) {
      return;
    }
    this.faultLatched = true;
    this.send({ type: "fault", code, message });
  }

  private send(message: WorkletToMainMessage): void {
    this.port.postMessage(message);
  }
}

registerProcessor("room-synth-processor", RoomSynthProcessor);
