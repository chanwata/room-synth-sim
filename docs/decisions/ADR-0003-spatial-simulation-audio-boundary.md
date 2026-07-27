# ADR-0003: Spatial simulation and audio boundary

## Status

Accepted

## Decision

- Movement and non-player behavior run on the main thread with a fixed 60 Hz simulation step.
- Room geometry, collision, ear positions, and speaker-to-ear acoustic paths are pure TypeScript modules with no React dependency.
- Each ear path independently resolves distance gain, `distance / 343` delay, directivity, wall transmission, body occlusion, and head shadow.
- The main thread sends only a serializable aggregate stereo state to `AudioEngineFacade`.
- Delay-line reads, low-pass filtering, gain smoothing, and monitor crossfade run in the AudioWorklet.
- Acoustic targets are smoothed over 150 ms so monitor and geometry changes do not click.
- Analysis rendering consumes the same path result as the audio parameter builder.

## Consequences

The UI and simulation can be tested without a browser audio device, while sample-by-sample work remains off the main thread. Visualization and playback use one acoustic model. The current MVP aggregates multiple speaker paths per ear before the AudioWorklet; a future multi-bus renderer can preserve the same message boundary while sending per-path buses.
