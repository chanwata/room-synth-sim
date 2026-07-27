# ADR-0005: Four-layer history and branching

## Status

Accepted

## Decision

- Audio, Spatial, Performer, and Body history are separate typed arrays; they are never stored as one polymorphic event stream.
- Audio, Spatial, and Body frames are captured by a 10 Hz main-thread sampler. Performer gestures are appended at interaction time.
- Dwell and facing attention are separate measurements. Facing attention accumulates only while a body remains oriented toward a target.
- History inspection changes an inspection cursor only; it never rewinds the live session.
- Resuming from a past time creates a child session with an immutable parent reference and a branch point.
- Mixing addresses one session and one layer at a time and carries independent weight, time range, entity filters, decay, and read transforms.
- Resolved history influence crosses into the audio system only as low-rate parameters.

## Consequences

Sessions remain auditable and branching cannot mutate recorded source history. Layer-specific mixing and filtering stay explicit. Long sessions will eventually need chunking or compression, but that storage optimization cannot collapse the four semantic layers.
