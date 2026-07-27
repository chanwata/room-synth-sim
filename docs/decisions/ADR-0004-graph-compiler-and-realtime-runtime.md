# ADR-0004: Graph compiler and real-time runtime

## Status

Accepted

## Decision

- Graph editing uses typed nodes, typed ports, explicit edges, and versioned graph data.
- Compilation is a main-thread operation separate from the AudioWorklet runtime.
- The compiler validates node references, ports, signal kinds, input multiplicity, and graph cycles before producing indexed runtime data.
- `FeedbackDelay` is the only stateful cycle boundary. Cycles without that boundary are rejected.
- Feedback delay has a minimum block delay, feedback is clamped to ±0.95, and the write path is saturated.
- Runtime node output buffers and delay buffers are allocated during graph configuration, not in the sample loop.
- AudioFile decoding occurs on the main thread; only decoded samples are transferred to the runtime.
- The runtime applies node-parameter smoothing, bypass, solo, metering, hard limiting, non-finite detection, excessive-signal detection, fault latching, and emergency mute.

## Consequences

Invalid graphs cannot enter the real-time processor. Graph changes may allocate during configuration, but steady-state sample processing does not. AudioWorklet faults are reported to the main thread, reflected in application state, and cleared only by an explicit engine restart/reset.
