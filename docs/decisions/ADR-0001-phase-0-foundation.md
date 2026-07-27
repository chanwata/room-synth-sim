# ADR-0001: Phase 0 foundation

## Status

Accepted

## Decision

- UI runtime is React on Vite with strict TypeScript.
- Application state begins in Zustand.
- Audio access is isolated behind `AudioEngineFacade`.
- Audio block processing runs in an AudioWorklet.
- Project persistence uses a typed IndexedDB repository built on `idb`.
- Unit and integration tests use Vitest; browser journeys use Playwright.
- PixiJS is reserved for the spatial canvas and React Flow for the synth graph.

## Consequences

UI components do not receive raw Web Audio nodes. Emergency mute is applied both at the main-thread master gain and inside the AudioWorklet. Future domain and simulation modules stay independent from React.
