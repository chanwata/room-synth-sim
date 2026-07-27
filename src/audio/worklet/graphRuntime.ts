import type {
  CompiledGraphNode,
  CompiledSynthGraph,
} from "../compiler/compileGraph";

const MAX_DELAY_SECONDS = 4;
const MAX_BLOCK_SIZE = 128;

interface RuntimeNode {
  source: CompiledGraphNode;
  output: Float32Array;
  phase: number;
  filterState: number;
  randomState: number;
  delayBuffer: Float32Array | null;
  delayIndex: number;
  smoothedParameters: Record<
    string,
    { current: number; target: number; coefficient: number }
  >;
  audioData: Float32Array | null;
  audioPosition: number;
}

function numberParam(
  node: RuntimeNode,
  name: string,
  fallback: number,
): number {
  const smoother = node.smoothedParameters[name];
  if (smoother !== undefined) {
    smoother.current +=
      (smoother.target - smoother.current) * smoother.coefficient;
    node.source.params[name] = smoother.current;
    return smoother.current;
  }
  const value = node.source.params[name];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export class RealtimeGraphRuntime {
  private nodes: RuntimeNode[] = [];
  private speakerOutputNodeIndices: number[] = [];
  private monitorOutputNodeIndices: number[] = [];
  private soloNodeIndex: number | null = null;

  constructor(private readonly runtimeSampleRate: number) {}

  configure(graph: CompiledSynthGraph): void {
    this.nodes = graph.nodes.map((source, index) => {
      const needsDelay =
        source.type === "Delay" ||
        source.type === "FeedbackDelay" ||
        source.type === "Granular";
      return {
        source: {
          ...source,
          params: { ...source.params },
          incomingNodeIndices: [...source.incomingNodeIndices],
        },
        output: new Float32Array(MAX_BLOCK_SIZE),
        phase: 0,
        filterState: 0,
        randomState: (0x9e3779b9 ^ (index * 2_654_435_761)) >>> 0,
        delayBuffer: needsDelay
          ? new Float32Array(
              Math.ceil(this.runtimeSampleRate * MAX_DELAY_SECONDS) +
                MAX_BLOCK_SIZE,
            )
          : null,
        delayIndex: 0,
        smoothedParameters: {},
        audioData: null,
        audioPosition: 0,
      };
    });
    this.speakerOutputNodeIndices = [...graph.speakerOutputNodeIndices];
    this.monitorOutputNodeIndices = [...graph.monitorOutputNodeIndices];
  }

  setNodeParameter(
    nodeId: string,
    parameter: string,
    value: number | string | boolean,
    smoothingMs = 0,
  ): void {
    const node = this.nodes.find((candidate) => candidate.source.id === nodeId);
    if (node !== undefined) {
      const previous = node.source.params[parameter];
      if (
        typeof value === "number" &&
        Number.isFinite(value) &&
        smoothingMs > 0
      ) {
        node.smoothedParameters[parameter] = {
          current:
            typeof previous === "number" && Number.isFinite(previous)
              ? previous
              : value,
          target: value,
          coefficient:
            1 -
            Math.exp(
              -1 /
                Math.max(
                  1,
                  this.runtimeSampleRate * (smoothingMs / 1_000),
                ),
            ),
        };
      } else {
        delete node.smoothedParameters[parameter];
        node.source.params[parameter] = value;
      }
    }
  }

  setNodeBypass(nodeId: string, bypassed: boolean): void {
    const node = this.nodes.find((candidate) => candidate.source.id === nodeId);
    if (node !== undefined) {
      node.source.bypassed = bypassed;
    }
  }

  setAudioFileData(nodeId: string, samples: Float32Array): void {
    const node = this.nodes.find((candidate) => candidate.source.id === nodeId);
    if (node !== undefined && node.source.type === "AudioFile") {
      node.audioData = samples;
      node.audioPosition = 0;
    }
  }

  setSoloNode(nodeId: string | null): void {
    if (nodeId === null) {
      this.soloNodeIndex = null;
      return;
    }
    const nodeIndex = this.nodes.findIndex(
      (node) => node.source.id === nodeId,
    );
    this.soloNodeIndex = nodeIndex < 0 ? null : nodeIndex;
  }

  processSample(
    sampleIndex: number,
    virtualMicrophoneSample: number,
    historyAudioSample = 0,
  ): number {
    for (let nodeIndex = 0; nodeIndex < this.nodes.length; nodeIndex += 1) {
      const node = this.nodes[nodeIndex];
      if (node === undefined) {
        continue;
      }

      let input = 0;
      for (const incomingIndex of node.source.incomingNodeIndices) {
        input += this.nodes[incomingIndex]?.output[sampleIndex] ?? 0;
      }
      node.output[sampleIndex] = this.processNode(
        node,
        input,
        virtualMicrophoneSample,
        historyAudioSample,
      );
    }

    if (this.soloNodeIndex !== null) {
      const soloNode = this.nodes[this.soloNodeIndex];
      return soloNode?.output[sampleIndex] ?? 0;
    }

    let speakerSample = 0;
    for (const nodeIndex of this.speakerOutputNodeIndices) {
      const node = this.nodes[nodeIndex];
      if (node !== undefined) {
        speakerSample += node.output[sampleIndex] ?? 0;
      }
    }

    if (this.speakerOutputNodeIndices.length === 0) {
      for (const nodeIndex of this.monitorOutputNodeIndices) {
        speakerSample += this.nodes[nodeIndex]?.output[sampleIndex] ?? 0;
      }
    }

    return speakerSample;
  }

  private processNode(
    node: RuntimeNode,
    input: number,
    virtualMicrophoneSample: number,
    historyAudioSample: number,
  ): number {
    if (!node.source.enabled) {
      return 0;
    }
    if (node.source.bypassed) {
      return input;
    }

    switch (node.source.type) {
      case "Oscillator": {
        const frequency = Math.max(
          0,
          Math.min(
            this.runtimeSampleRate * 0.45,
            numberParam(node, "frequencyHz", 220),
          ),
        );
        const gain = numberParam(node, "gain", 0.15);
        const waveform = node.source.params.waveform;
        const normalizedPhase = node.phase / (Math.PI * 2);
        const sample =
          waveform === "square"
            ? node.phase < Math.PI
              ? 1
              : -1
            : waveform === "saw"
              ? normalizedPhase * 2 - 1
              : Math.sin(node.phase);
        node.phase += (Math.PI * 2 * frequency) / this.runtimeSampleRate;
        if (node.phase >= Math.PI * 2) {
          node.phase -= Math.PI * 2;
        }
        return sample * gain;
      }
      case "Noise": {
        node.randomState =
          (Math.imul(node.randomState, 1_664_525) + 1_013_904_223) >>> 0;
        return (
          ((node.randomState / 0xffff_ffff) * 2 - 1) *
          numberParam(node, "gain", 0.08)
        );
      }
      case "AudioFile": {
        const data = node.audioData;
        if (data === null || data.length === 0) {
          return 0;
        }
        const sample = data[node.audioPosition] ?? 0;
        node.audioPosition += 1;
        if (node.audioPosition >= data.length) {
          node.audioPosition =
            node.source.params.loop === false ? data.length : 0;
        }
        return sample * numberParam(node, "gain", 1);
      }
      case "VirtualMicrophone":
        return (
          virtualMicrophoneSample * numberParam(node, "gain", 0.4)
        );
      case "HistoryAudio":
        return historyAudioSample * numberParam(node, "gain", 0.5);
      case "Gain":
        return input * numberParam(node, "gain", 0.7);
      case "Mixer":
      case "MatrixMixer":
        return input * numberParam(node, "gain", 1);
      case "Delay":
        return this.processDelay(node, input, false);
      case "FeedbackDelay":
        return this.processDelay(node, input, true);
      case "Filter": {
        const cutoff = Math.max(
          20,
          Math.min(
            this.runtimeSampleRate * 0.45,
            numberParam(node, "cutoffHz", 4_000),
          ),
        );
        const coefficient =
          1 - Math.exp((-2 * Math.PI * cutoff) / this.runtimeSampleRate);
        node.filterState += coefficient * (input - node.filterState);
        return node.filterState;
      }
      case "Saturation":
        return Math.tanh(input * numberParam(node, "drive", 1.5));
      case "Granular":
        return this.processGranular(node, input);
      case "SpatialRouter":
      case "SpeakerOutput":
      case "MonitorOutput":
      case "Recorder":
        return input * numberParam(node, "gain", 1);
      case "ListenerPosition":
      case "PerformerPosition":
      case "Distance":
      case "DwellHistory":
      case "PerformerGestureHistory":
        return numberParam(node, "value", 0);
      case "Random": {
        node.randomState =
          (Math.imul(node.randomState, 1_103_515_245) + 12_345) >>> 0;
        const minimum = numberParam(node, "min", 0);
        const maximum = numberParam(node, "max", 1);
        return minimum + (maximum - minimum) * (node.randomState / 0xffff_ffff);
      }
      case "LFO": {
        const frequency = Math.max(
          0,
          numberParam(node, "frequencyHz", 0.5),
        );
        const minimum = numberParam(node, "min", 0);
        const maximum = numberParam(node, "max", 1);
        const amount = (Math.sin(node.phase) + 1) / 2;
        node.phase += (Math.PI * 2 * frequency) / this.runtimeSampleRate;
        if (node.phase >= Math.PI * 2) {
          node.phase -= Math.PI * 2;
        }
        return minimum + (maximum - minimum) * amount;
      }
    }
  }

  private processDelay(
    node: RuntimeNode,
    input: number,
    feedbackEnabled: boolean,
  ): number {
    const buffer = node.delayBuffer;
    if (buffer === null) {
      return input;
    }

    const minimumDelaySamples = feedbackEnabled ? MAX_BLOCK_SIZE : 1;
    const delaySamples = Math.max(
      minimumDelaySamples,
      Math.min(
        buffer.length - 1,
        Math.round(
          (numberParam(node, "delayMs", 120) / 1_000) *
            this.runtimeSampleRate,
        ),
      ),
    );
    const readIndex =
      (node.delayIndex - delaySamples + buffer.length) % buffer.length;
    const delayed = buffer[readIndex] ?? 0;
    const feedback = feedbackEnabled
      ? Math.max(
          -0.95,
          Math.min(0.95, numberParam(node, "feedback", 0.35)),
        )
      : 0;
    buffer[node.delayIndex] = Math.tanh(input + delayed * feedback);
    node.delayIndex = (node.delayIndex + 1) % buffer.length;

    const wet = Math.max(
      0,
      Math.min(1, numberParam(node, "wet", 1)),
    );
    return input * (1 - wet) + delayed * wet;
  }

  private processGranular(node: RuntimeNode, input: number): number {
    const buffer = node.delayBuffer;
    if (buffer === null) {
      return input;
    }
    buffer[node.delayIndex] = input;
    node.randomState =
      (Math.imul(node.randomState, 1_664_525) + 1_013_904_223) >>> 0;
    const random = (node.randomState / 0xffff_ffff) * 2 - 1;
    const grainSamples = Math.round(
      (Math.max(5, Math.min(500, numberParam(node, "grainMs", 80))) / 1_000) *
        this.runtimeSampleRate,
    );
    const jitter = Math.max(
      0,
      Math.min(1, numberParam(node, "jitter", 0.1)),
    );
    const readOffset = Math.max(
      1,
      Math.round(grainSamples * (1 + random * jitter)),
    );
    const readIndex =
      (node.delayIndex - readOffset + buffer.length) % buffer.length;
    const grainSample = buffer[readIndex] ?? 0;
    node.delayIndex = (node.delayIndex + 1) % buffer.length;
    return Math.tanh((input + grainSample) * 0.7);
  }
}
