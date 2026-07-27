# Room Synth Implementation Plan

## Current status

- Phase 0 and milestone implementation passes M1 through M5 are complete.
- The current automated suite passes, but an independent audit found remaining full-spec gaps.
- Audit remediation is tracked in [`AUDIT_REPORT.md`](AUDIT_REPORT.md); acceptance claims are calibrated in [`ACCEPTANCE_STATUS.md`](ACCEPTANCE_STATUS.md).

## Delivery rules

Every task includes implementation, unit tests, integration tests where boundaries are crossed, relevant Google Chrome E2E coverage, documentation, and an ADR for material design decisions.

A task is complete only when:

- `npm run verify` passes.
- Relevant Playwright tests pass.
- Existing tests have no regressions.
- Acceptance criteria have been exercised.
- Audio block processing remains inside the AudioWorklet.
- Domain and simulation modules remain independent from React.

## M1: Spatial Listening

Acceptance criteria: 1–9, 23, 24.

Status: Complete.

### M1-1 Domain and geometry

- Define Room, Wall, MaterialPreset, Speaker, VirtualMicrophone, and Body.
- Establish the meter-based coordinate and orientation convention.
- Implement vector, segment, polygon, oriented ellipse, and ear-position primitives.
- Validate polygon shape, finite coordinates, degeneracy, self-intersection, and extreme-size warnings.
- Expand the sample project to the complete M1 domain shape.

### M1-2 Editor commands and spatial canvas

- Add domain commands for create, move, update, duplicate, and delete.
- Render the room and entities in PixiJS.
- Add polygon vertex editing, drag placement, numeric editing, selection, and grid snap.
- Keep UI mutation behind domain commands in preparation for Undo/Redo.

### M1-3 Movement and collision

- Add a fixed 60 Hz simulation clock.
- Implement WASD, pointer-facing, and click-to-move.
- Constrain bodies to the room and stop on body collisions.
- Add Static, Path Follow, and Random Walk behavior foundations.

### M1-4 Acoustic path solver

- Compute independent speaker-to-ear paths.
- Add distance gain, propagation delay, and source directivity.
- Add wall transmission and low-pass parameters.
- Add body and head occlusion.
- Send serializable path parameters to the AudioWorklet at 30–60 Hz.

### M1-5 Listening and analysis

- Add monitor-target selection by canvas, list, and shortcut.
- Crossfade monitor changes over 100–300 ms.
- Add listening and analysis presentation modes.
- Add individually switchable path, delay, transmission, occlusion, and trajectory layers.

## M2: Recursive Audio Graph

Acceptance criteria: 10–13, 25.

Status: Complete.

- Define typed graph nodes, ports, edges, and channel rules.
- Compile graph structure separately from the AudioWorklet runtime.
- Topologically sort acyclic regions and treat FeedbackDelay as the only cycle boundary.
- Reject zero-delay cycles at compile time.
- Implement MVP input, processing, control, and output nodes.
- Route VirtualMicrophone → Graph → Speaker.
- Add React Flow editing, solo, bypass, meters, and graph JSON synchronization.
- Add master limiting, per-path limiting, non-finite detection, excessive-signal detection, dropout counting, overload warning, reset, and emergency mute.

## M3: Performer Mode

Acceptance criterion: 14.

Status: Complete.

- Build knob, fader, XY pad, toggle, and trigger controls.
- Add range, curve, and smoothing mappings.
- Switch between performer and listener control.
- Record values, change rates, gestures, and trigger timing.
- Verify UI-to-AudioWorklet parameter propagation.

## M4: History Dynamics

Acceptance criteria: 15–19.

Status: Complete.

- Store Audio, Spatial, Performer, and Body history as independent layers.
- Capture body history at 10 Hz without blocking audio.
- Track dwell and facing attention separately.
- Apply non-use decay and transformed history readout.
- Add session branch, duplicate, mix, delete, and compare.
- Always create a branch when resuming from the past.
- Filter and mix by layer, time range, body, and performer.
- Visualize active history influence.

## M5: Packaging and Hardening

Acceptance criteria: 20–22.

Status: Complete.

- Define a versioned `.roomsynth` ZIP manifest.
- Package assets, sessions, histories, and snapshots.
- Add manual save, autosave, migration, and recovery.
- Add command-based Undo/Redo.
- Deduplicate audio assets.
- Add corrupted-package and AudioWorklet recovery paths.
- Verify offline operation.
- Pass the 16-speaker / 16-microphone / 16-body load test.

## Performance gates

- Interaction-to-audio change target: 50 ms or less.
- Simulation display target: 60 fps.
- Body history capture: 10 Hz.
- Meter updates: 20–30 Hz.
- Acoustic parameter updates: 30–60 Hz.
- No avoidable allocation in the AudioWorklet processing loop.

## Completion record

- Implementation completed: 2026-07-27.
- `npm run verify`: lint, strict typecheck, 21 Vitest files / 71 tests, and production build passed.
- `npm run test:e2e`: 11 Playwright journeys passed in Google Chrome.
- `npm run test:load`: the 16 / 16 / 16 load target passed.
- Design decisions: ADR-0001 through ADR-0006.
