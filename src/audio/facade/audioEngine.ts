import processorUrl from "../worklet/roomSynthProcessor.ts?worker&url";
import {
  isWorkletToMainMessage,
  type MainToWorkletMessage,
} from "../protocol/messages";
import type { StereoSpatialState } from "../../simulation/acoustics/pathSolver";
import type { SynthGraph } from "../../domain/graph/graph";
import {
  compileSynthGraph,
  type GraphCompileResult,
} from "../compiler/compileGraph";

const PING_TIMEOUT_MS = 2_000;
const RENDER_TIMEOUT_MS = 2_000;

export interface AudioDiagnostics {
  peak: number;
  rms: number;
  cpuLoad: number;
  dropoutCount: number;
  fault: {
    code: "NON_FINITE_SAMPLE" | "EXCESSIVE_SIGNAL" | "PROCESSOR_ERROR";
    message: string;
  } | null;
}

class AudioEngineFacade {
  private context: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private masterGain: GainNode | null = null;
  private pingSequence = 0;
  private renderSequence = 0;
  private diagnostics: AudioDiagnostics = {
    peak: 0,
    rms: 0,
    cpuLoad: 0,
    dropoutCount: 0,
    fault: null,
  };
  private readonly diagnosticsListeners = new Set<
    (diagnostics: AudioDiagnostics) => void
  >();

  async start(): Promise<void> {
    if (this.context === null) {
      const context = new AudioContext({ latencyHint: "interactive" });
      await context.audioWorklet.addModule(processorUrl);

      const workletNode = new AudioWorkletNode(context, "room-synth-processor", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });
      const masterGain = context.createGain();
      masterGain.gain.value = 0;

      workletNode.addEventListener("processorerror", () => {
        this.diagnostics = {
          ...this.diagnostics,
          fault: {
            code: "PROCESSOR_ERROR",
            message: "AudioWorklet processor stopped unexpectedly.",
          },
        };
        this.notifyDiagnostics();
      });
      workletNode.connect(masterGain);
      masterGain.connect(context.destination);
      workletNode.port.onmessage = (event: MessageEvent<unknown>) => {
        const message = event.data;
        if (
          isWorkletToMainMessage(message) &&
          message.type === "meter"
        ) {
          this.diagnostics = {
            ...this.diagnostics,
            peak: message.peak,
            rms: message.rms,
            cpuLoad: message.cpuLoad,
            dropoutCount: message.dropoutCount,
          };
          this.notifyDiagnostics();
        }
        if (
          isWorkletToMainMessage(message) &&
          message.type === "fault"
        ) {
          this.diagnostics = {
            ...this.diagnostics,
            fault: {
              code: message.code,
              message: message.message,
            },
          };
          this.notifyDiagnostics();
        }
      };

      this.context = context;
      this.workletNode = workletNode;
      this.masterGain = masterGain;
    }

    if (this.context.state === "suspended") {
      await this.context.resume();
    }

    this.postMessage({ type: "reset" });
    this.diagnostics = { ...this.diagnostics, fault: null };
    this.notifyDiagnostics();
    this.masterGain?.gain.setValueAtTime(0.5, this.context.currentTime);
  }

  async ping(): Promise<void> {
    const workletNode = this.workletNode;
    if (workletNode === null) {
      throw new Error("Audio engine has not started.");
    }

    const requestId = `ping-${this.pingSequence}`;
    this.pingSequence += 1;

    await new Promise<void>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        workletNode.port.removeEventListener("message", handleMessage);
        reject(new Error("AudioWorklet ping timed out."));
      }, PING_TIMEOUT_MS);

      const handleMessage = (event: MessageEvent<unknown>) => {
        const message = event.data;
        if (
          isWorkletToMainMessage(message) &&
          message.type === "pong" &&
          message.requestId === requestId
        ) {
          window.clearTimeout(timeoutId);
          workletNode.port.removeEventListener("message", handleMessage);
          resolve();
        }
      };

      workletNode.port.addEventListener("message", handleMessage);
      workletNode.port.start();
      this.postMessage({ type: "ping", requestId });
    });
  }

  async waitForRender(): Promise<void> {
    const workletNode = this.workletNode;
    if (workletNode === null) {
      throw new Error("Audio engine has not started.");
    }

    const requestId = `render-${this.renderSequence}`;
    this.renderSequence += 1;

    await new Promise<void>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        workletNode.port.removeEventListener("message", handleMessage);
        reject(new Error("AudioWorklet render timed out."));
      }, RENDER_TIMEOUT_MS);

      const handleMessage = (event: MessageEvent<unknown>) => {
        const message = event.data;
        if (
          isWorkletToMainMessage(message) &&
          message.type === "rendered" &&
          message.requestId === requestId
        ) {
          window.clearTimeout(timeoutId);
          workletNode.port.removeEventListener("message", handleMessage);
          resolve();
        }
      };

      workletNode.port.addEventListener("message", handleMessage);
      workletNode.port.start();
      this.postMessage({ type: "render-check", requestId });
    });
  }

  emergencyStop(): void {
    if (this.context !== null && this.masterGain !== null) {
      this.masterGain.gain.cancelScheduledValues(this.context.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.context.currentTime);
    }
    this.postMessage({ type: "emergency-stop" });
  }

  updateSpatialState(state: StereoSpatialState): void {
    this.postMessage({
      type: "spatial-state",
      ...state,
    });
  }

  configureGraph(graph: SynthGraph): GraphCompileResult {
    const result = compileSynthGraph(graph);
    if (result.ok) {
      this.postMessage({ type: "configure-graph", graph: result.graph });
    }
    return result;
  }

  setNodeParameter(
    nodeId: string,
    parameter: string,
    value: number | string | boolean,
    smoothingMs = 0,
  ): void {
    this.postMessage({
      type: "set-node-parameter",
      nodeId,
      parameter,
      value,
      smoothingMs,
    });
  }

  setNodeBypass(nodeId: string, bypassed: boolean): void {
    this.postMessage({ type: "set-node-bypass", nodeId, bypassed });
  }

  setAudioFileData(nodeId: string, samples: Float32Array): void {
    this.postMessage({ type: "set-audio-file-data", nodeId, samples });
  }

  async decodeAndSetAudioFile(
    nodeId: string,
    encodedAudio: ArrayBuffer,
  ): Promise<void> {
    await this.start();
    const context = this.context;
    if (context === null) {
      throw new Error("Audio context is unavailable.");
    }
    const decoded = await context.decodeAudioData(encodedAudio.slice(0));
    const samples = new Float32Array(decoded.length);
    for (
      let channelIndex = 0;
      channelIndex < decoded.numberOfChannels;
      channelIndex += 1
    ) {
      const channel = decoded.getChannelData(channelIndex);
      for (let sampleIndex = 0; sampleIndex < channel.length; sampleIndex += 1) {
        samples[sampleIndex] =
          (samples[sampleIndex] ?? 0) +
          (channel[sampleIndex] ?? 0) / decoded.numberOfChannels;
      }
    }
    this.setAudioFileData(nodeId, samples);
  }

  setSoloNode(nodeId: string | null): void {
    this.postMessage({ type: "set-solo-node", nodeId });
  }

  setHistoryInfluence(audioLevel: number): void {
    this.postMessage({
      type: "set-history-influence",
      audioLevel: Math.max(-2, Math.min(2, audioLevel)),
    });
  }

  subscribeDiagnostics(
    listener: (diagnostics: AudioDiagnostics) => void,
  ): () => void {
    this.diagnosticsListeners.add(listener);
    listener(this.diagnostics);
    return () => this.diagnosticsListeners.delete(listener);
  }

  getDiagnostics(): AudioDiagnostics {
    return structuredClone(this.diagnostics);
  }

  private notifyDiagnostics(): void {
    for (const listener of this.diagnosticsListeners) {
      listener(this.diagnostics);
    }
  }

  private postMessage(message: MainToWorkletMessage): void {
    this.workletNode?.port.postMessage(message);
  }
}

export const audioEngine = new AudioEngineFacade();
